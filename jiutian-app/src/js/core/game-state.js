/* ==== js/core/game-state.js ==== */
/* 《九天仙途》核心状态管理与数值公式（唯一权威实现，v5 构筑与经济增强版） */
window.JT = window.JT || { Data: {}, Core: {}, Systems: {}, UI: {} };

const $ = (s) => document.querySelector(s);
const rnd = (n) => Math.floor(Math.random() * n);
const pick = (a) => a[rnd(a.length)];
const ch = (p) => Math.random() < p;
const fm = (n) => (n >= 1e8 ? (n / 1e8).toFixed(1) + "亿" : n >= 1e4 ? (n / 1e4).toFixed(1) + "万" : Math.floor(n));

/* 确定性世界演化随机源（基于 G.wSeed，同存档同种子推演完全可复现） */
function wRand() {
  if (!G) return Math.random();
  let s = Number.isFinite(G.wSeed) ? (G.wSeed >>> 0) : 135792468;
  s = (s * 1664525 + 1013904223) >>> 0;
  G.wSeed = s;
  return s / 4294967296;
}
const wRnd = (n) => Math.floor(wRand() * n);
const wPick = (a) => a[wRnd(a.length)];
const wCh = (p) => wRand() < p;

/* 唯一全局运行态指针，由 SaveSystem 与 UI 统一维护 */
let G = null, cur = null, tab = 0, shop = 0, rr = null, nv = "", dg = null, tre = 0, idt = null, fw = null;
let sec = 1, stier = 0, invC = "全部", invS = 0, invQ = "", wsM = "e", scx = 0, slot = 1;
const BAL = { hp: 0.025, at: 0.015, eh: 1.55, ea: 1.2, gb: 1.95 }, GCAP = 80, SCHEMA = 8;

/* 境界（支持飞升后上界9..11境）、物品阶数上限(0..8)、地点、流派、体质与轮回天赋读取 */
const RT = () => Math.min(G && G.ascended ? 11 : 8, G.lv >> 2);
const IT = () => Math.min(8, RT());
const rn = () => R[RT()] + S[G.lv % 4];
const tr = (l) => Math.min(8, l >> 2);
const YR = () => Math.floor(G.m / 12);
const tk = (k) => +k.split(":").pop();
const LC = () => L_[G.loc] || L_["青云镇"];
const tr0 = () => tr(LC().lv);
const M = () => (G.ms == null ? {} : MS[G.ms]);
const SKY = () => Object.keys(L_).find((k) => L_[k].sky) || "昆仑天墟";
const conObj = () => (G && G.con && (CONSTITUTIONS[G.con] || (typeof AWAKENED_CONS !== "undefined" && AWAKENED_CONS[G.con]))) || null;
const conB = (k) => (conObj() && conObj().eff && conObj().eff[k]) || 0;
const rootB = (k) => (G && G.r && typeof ROOT_BON !== "undefined" && ROOT_BON[G.r] && ROOT_BON[G.r][k]) || 0;
const titleB = (k) => (G && G.curTitle && typeof TITLES !== "undefined" && TITLES[G.curTitle] && TITLES[G.curTitle].bon && TITLES[G.curTitle].bon[k]) || 0;
const pathObj = () => (G && G.path && PATHS[G.path] ? PATHS[G.path] : PATHS["剑修"]);
const pathB = (k) => (pathObj().bon && pathObj().bon[k]) || 0;
const reincB = (k) => (G && G.reincTalent && typeof REINC_TALENTS !== "undefined" && REINC_TALENTS[G.reincTalent] && REINC_TALENTS[G.reincTalent].bon && REINC_TALENTS[G.reincTalent].bon[k]) || 0;

/* 功法组合羁绊与心法被动计算 */
function activeTechCombos() {
  if (!G || !Array.isArray(G.tc) || typeof TECH_COMBOS === "undefined") return [];
  return TECH_COMBOS.filter((cb) => {
    let ok1 = cb.req.every((t) => G.tc.includes(t));
    let ok2 = Array.isArray(cb.altReq) && cb.altReq.every((t) => G.tc.includes(t));
    return ok1 || ok2;
  });
}

function passiveTechBon(k) {
  if (!G || !Array.isArray(G.tc)) return 0;
  let sum = 0;
  G.tc.forEach((t) => {
    let sk = T[t];
    if (sk && sk.passive && sk.passive[k]) {
      let br = G.tbk && G.tbk[t];
      let mult = br === "a" ? 1.25 : 1;
      sum += sk.passive[k] * mult;
    }
    if (sk && sk.passive && k === "cult" && G.tbk && G.tbk[t] === "b") sum += 0.05;
  });
  activeTechCombos().forEach((cb) => {
    if (cb.bon && cb.bon[k]) sum += cb.bon[k];
  });
  return sum;
}

/* 装备套装计算 */
function activeGearSets() {
  if (!G || !G.eq || typeof GEAR_SETS === "undefined") return {};
  let cnt = {};
  ["w", "a", "b"].forEach((s) => {
    let g = G.eq[s];
    if (g && g.set && GEAR_SETS[g.set]) cnt[g.set] = (cnt[g.set] || 0) + 1;
  });
  let res = {};
  Object.keys(cnt).forEach((sn) => {
    let c = cnt[sn], info = GEAR_SETS[sn];
    if (c >= 2) res[sn] = { count: c, b2: true, b3: c >= 3, info };
  });
  return res;
}

function setBon(k) {
  let sets = activeGearSets(), sum = 0;
  Object.values(sets).forEach((s) => {
    if (s.b2 && s.info.b2 && s.info.b2[k]) sum += s.info.b2[k];
    if (s.b3 && s.info.b3 && s.info.b3[k]) sum += s.info.b3[k];
  });
  return sum;
}

function gearGemBon(k) {
  if (!G || !G.eq || typeof GEMS === "undefined") return 0;
  let sum = 0;
  ["w", "a", "b"].forEach((s) => {
    let g = G.eq[s];
    if (g && g.gem && GEMS[g.gem] && GEMS[g.gem].bon[k]) sum += GEMS[g.gem].bon[k];
  });
  return sum;
}

/* 技艺、阵道、词条计算（含 TR_CAP 严格封顶防膨胀） */
const AI = (n) => ART.findIndex((a) => a.n === n);
const SL = (e) => Math.min(12, Math.floor(Math.sqrt((e || 0) / 6)));
const ML = (t) => Math.min(9, Math.floor(Math.sqrt(((G.tm || {})[t] || 0) / 5)));
const ZL = (id) => Math.min(9, Math.floor(Math.sqrt(((G.zf || {})[id] || 0) / 4)));
const ZD = () => SL(G.zd) + Math.floor(passiveTechBon("zdLv")) + (pathB("arrayLv") || 0);

const TR = (k) => {
  let artV = Object.values(G.eq || {}).reduce(
    (s, g) => s + (g && g.u != null && ART[g.u] ? (ART[g.u].tr[k] || 0) * (1 + 0.2 * (g.l || 0)) : 0),
    0
  );
  let afV = Object.values(G.eq || {}).reduce((s, g) => {
    if (!g || !Array.isArray(g.af)) return s;
    return s + g.af.filter((x) => x.k === k).reduce((ss, x) => ss + (x.v || 0), 0);
  }, 0);
  let raw = artV + afV + gearGemBon(k) + setBon(k) + passiveTechBon(k) + rootB(k) + titleB(k) + (k === "cult" || k === "crit" || k === "def" ? reincB(k) : 0);
  return Math.min(TR_CAP[k] || 1, raw);
};

const rv = (g) => {
  g.b = g.b || g.v;
  g.v = Math.floor(g.b * (1 + 0.1 * (g.e || 0)) * (1 + 0.18 * (g.l || 0)));
};

/* 装备与背包法器温养共鸣计算 */
const gs = (g) => (g.s === "w" ? { at: g.v } : g.s === "a" ? { df: Math.floor(g.v * 0.7), hp: g.v * 3 } : { at: g.v * 0.5, df: g.v * 0.3, hp: g.v * 6 });
const GA = (k) => Object.values(G.eq).reduce((s, g) => s + (g ? gs(g)[k] || 0 : 0), 0);
const TW = () => 1 + Math.floor((G.tw || 0) / 10) * 0.02;
const bagResonance = () => {
  if (!G || !Array.isArray(G.gear)) return { at: 0, df: 0, hp: 0 };
  let at = 0, df = 0, hp = 0;
  G.gear.forEach((g) => {
    let s = gs(g), rt = g.u != null ? 0.22 : 0.08;
    at += (s.at || 0) * rt;
    df += (s.df || 0) * rt;
    hp += (s.hp || 0) * rt;
  });
  return { at: Math.floor(at), df: Math.floor(df), hp: Math.floor(hp) };
};

/* 核心四维属性（融合境界成长、单/双灵根、体质、流派、称号、心法羁绊、套装灵珠、镇妖塔威、装备与共鸣） */
const HP = () => Math.floor(
  (60 + G.lv * 42 + RT() * 30 + G.s.根骨 * 6 + SL(G.tb) * 15 + (/土灵根/.test(G.r) ? G.lv * 15 : 0) + GA("hp") + bagResonance().hp) *
  (M().hp || 1) * (1 + TR("hpx")) * (1 + passiveTechBon("hp")) * (1 + RT() * 0.08) * TW() *
  (conB("hp") ? 1.25 : 1) * (pathB("hp") || 1) * (reincB("hp") || 1) * (1 + (conB("chaos") || 0) + titleB("allStat"))
);
const MP = () => Math.floor(
  (30 + G.lv * 14 + G.s.悟性 * 2 + SL(G.sn) * 8) *
  (conB("mp") ? 1.3 : 1) * (pathB("mp") || 1) * (1 + passiveTechBon("mp") + setBon("mp") + gearGemBon("mp") + (conB("chaos") || 0) + titleB("allStat"))
);
const AT = () => Math.floor(
  (8 + G.lv * 7.5 + RT() * 8 + (/金灵根|金雷灵根|金土灵根/.test(G.r) ? G.lv * 2 : 0) + GA("at") + bagResonance().at) *
  (M().a || 1) * (G.f.pet ? 1.08 : 1) * (1 + RT() * 0.06) * TW() *
  (conB("sword") ? 1.2 : 1) * (pathB("at") || 1) * (reincB("at") || 1) * (1 + passiveTechBon("at") + setBon("at") + gearGemBon("at") + rootB("at") + titleB("at") + titleB("allStat") + (conB("chaos") || 0))
);
const DF = () => Math.floor(
  (3 + G.lv * 3.2 + SL(G.tb) * 2 + (/水灵根|水木灵根/.test(G.r) ? G.lv * 2 : 0) + GA("df") + bagResonance().df) *
  (1 + RT() * 0.05) * (conB("hp") ? 1.15 : 1) * (pathB("df") || 1) * (1 + setBon("df") + gearGemBon("df") + rootB("df") + titleB("allStat") + (conB("chaos") || 0))
);
const NEEDL = (l) => Math.floor(40 * (1.5 ** l) * (l >= 8 ? 1 + (l - 7) * 0.14 : 1));
const NEED = () => NEEDL(G.lv);

/* 随机词条生成 */
function rollAffixes(q) {
  if (!q || typeof GEAR_AFFIX === "undefined") return [];
  let cnt = q >= 3 ? 3 : q >= 2 ? 2 : 1;
  let pool = GEAR_AFFIX.slice().sort(() => Math.random() - 0.5).slice(0, cnt);
  return pool.map((a) => ({
    k: a.k,
    v: +(a.min + (a.max - a.min) * (0.3 + Math.random() * 0.7) * (0.7 + q * 0.15)).toFixed(3)
  }));
}

/* 灵石收支统计工具（支持自动兜底对账，防止事件/奇遇漏记） */
function recordEcon(dir, cat, amt) {
  if (!G || !amt || amt <= 0) return;
  let v = Math.floor(amt);
  if (v <= 0) return;
  G.econ = G.econ || { in: 0, out: 0, by: {} };
  if (dir === "in") {
    G.econ.in += v;
    G._econLoggedDelta = (G._econLoggedDelta || 0) + v;
  } else {
    G.econ.out += v;
    G._econLoggedDelta = (G._econLoggedDelta || 0) - v;
  }
  let k = (dir === "in" ? "+" : "-") + cat;
  G.econ.by[k] = (G.econ.by[k] || 0) + v;
}
/* 自动对账：捕获直接修改 G.g 而未显式调用 recordEcon 的收支差额 */
function syncEconLedger() {
  if (!G || typeof G.g !== "number") return;
  if (typeof G._econLastG !== "number") {
    G._econLastG = G.g;
    G._econLoggedDelta = 0;
    return;
  }
  let actualDelta = G.g - G._econLastG;
  let unlogged = actualDelta - (G._econLoggedDelta || 0);
  if (unlogged > 0) {
    G.econ = G.econ || { in: 0, out: 0, by: {} };
    G.econ.in += Math.floor(unlogged);
    G.econ.by["+游历奇遇"] = (G.econ.by["+游历奇遇"] || 0) + Math.floor(unlogged);
  } else if (unlogged < 0) {
    let cost = Math.floor(-unlogged);
    G.econ = G.econ || { in: 0, out: 0, by: {} };
    G.econ.out += cost;
    G.econ.by["-游历事件"] = (G.econ.by["-游历事件"] || 0) + cost;
  }
  G._econLastG = G.g;
  G._econLoggedDelta = 0;
}

/* 物品与法器基础操作 */
const add = (k, c = 1) => (G.inv[k] = (G.inv[k] || 0) + c);
const dec = (k, c = 1) => {
  G.inv[k] -= c;
  if (G.inv[k] <= 0) delete G.inv[k];
};
const nm = (k) => {
  let [a, b, c] = k.split(":");
  return a === "h" ? HB[b] : a === "o" ? OR[b] : a === "c" ? NUM[b] + "阶妖丹" : a === "q" ? NUM[b] + "阶阵旗" : NUM[c] + "阶" + b + "丹";
};
const pr = (k) => {
  let [a, b, c] = k.split(":");
  return Math.floor(a === "h" ? 12 * 1.85 ** b : a === "o" ? 10 * 1.85 ** b : a === "c" ? 25 * 1.85 ** b : a === "q" ? 18 * 1.85 ** b : 50 * 1.9 ** c);
};
const mk = (s, t, q, setOpt) => {
  let v = Math.floor((12 + 14 * t) * [0.8, 1, 1.3, 1.8][q]);
  let setNames = typeof GEAR_SETS !== "undefined" ? Object.keys(GEAR_SETS) : [];
  let set = setOpt || (q >= 2 && setNames.length ? pick(setNames) : null);
  let af = rollAffixes(q);
  let baseN = ["凡", "灵", "宝", "仙"][q] + "品" + TN[t] + (s === "w" ? "飞剑" : s === "a" ? "宝甲" : pick(["玉佩", "铜铃", "宝塔", "灵幡", "葫芦", "宝镜", "法印"]));
  return { s, t, q, v, b: v, e: 0, l: 0, set, af, gem: null, n: (set ? "【" + set + "】" : "") + baseN };
};
const rq = (b = 1) => (ch(0.03 * b + 0.02) ? 3 : ch(0.12 * b) ? 2 : ch(0.4) ? 1 : 0);
const mkA = (i) => {
  let a = ART[i], v = Math.floor((12 + 14 * a.t) * 2.2);
  return { s: a.s, t: a.t, q: 3, v, b: v, e: 0, l: 0, x: 0, u: i, af: [], gem: null, n: a.n };
};
const gId = (id) => Object.values(G.eq).find((g) => g && g.id === id) || G.gear.find((g) => g.id === id);
const isEq = (g) => Object.values(G.eq).includes(g);
const hk = () => Object.keys(G.inv).filter((k) => k.startsWith("d:回春")).sort((a, b) => a.split(":")[2] - b.split(":")[2])[0];

/* 80 件硬上限：未锁普通优先自动出售，全锁或名宝兜底分解 */
function capG() {
  if (!G || !Array.isArray(G.gear)) return;
  let sold = [], forced = [], sg = 0, fg = 0;
  while (G.gear.length > GCAP) {
    let c = G.gear.filter((x) => !x.lk && x.u == null);
    if (!c.length) break;
    let w = c.reduce((a, b) => (b.v < a.v ? b : a));
    G.gear.splice(G.gear.indexOf(w), 1);
    sg += w.v * 6;
    sold.push(w.n);
  }
  while (G.gear.length > GCAP) {
    let c = G.gear.filter((x) => x.u == null);
    if (!c.length) c = G.gear;
    let w = c.reduce((a, b) => (b.v < a.v ? b : a));
    G.gear.splice(G.gear.indexOf(w), 1);
    fg += w.v * 6;
    forced.push(w.n);
  }
  if (sold.length) {
    G.g += sg;
    recordEcon("in", "法器满囊自动出售", sg);
    L("【法器囊已满（" + GCAP + "）】自动出售最差的未锁定法器：" + sold.slice(0, 3).join("、") + (sold.length > 3 ? "等" + sold.length + "件" : "") + "，得灵石" + fm(sg) + "。", "r");
  }
  if (forced.length) {
    G.g += fg;
    recordEcon("in", "法器满囊分解", fg);
    L("【法器囊硬上限（" + GCAP + "）】已锁法器仍超上限，自动分解最差者：" + forced.slice(0, 3).join("、") + (forced.length > 3 ? "等" + forced.length + "件" : "") + "，折价" + fm(fg) + "灵石。", "r");
  }
}
function gg(t, q) {
  let g = mk(pick(["w", "a", "b"]), t, q == null ? rq() : q);
  g.id = G.gid = (G.gid || 1) + 1;
  G.gear.push(g);
  capG();
  return g.n;
}
function ga(t) {
  let c = ART.map((a, i) => i).filter((i) => !ART[i].x && !G.own.includes(i) && ART[i].t <= t + 2);
  if (!c.length) return null;
  let i = pick(c);
  let g = mkA(i);
  g.id = G.gid = (G.gid || 1) + 1;
  G.gear.push(g);
  G.own.push(i);
  capG();
  return ART[i].n;
}

/* 日志与修仙传记记录 */
function L(t, c) {
  if (!G) return;
  G.log.push([t, c || ""]);
  G.lc = (G.lc || 0) + 1;
  if (G.log.length > 120) G.log.shift();
}
/* 重要行为结果同时写入日志与即时结果卡，关闭卡片后仍可在日志中回看。 */
function notifyResult(title, text, kind, rewards) {
  if (!G) return;
  G.resultCard = { title: String(title || "行动结果"), text: String(text || ""), kind: kind || "info", rewards: Array.isArray(rewards) ? rewards : [], at: G.m || 0 };
}
function clearResult() { if (G) G.resultCard = null; }
window.JT.Core.Notify = { notifyResult, clearResult };
function addBio(title, detail) {
  if (!G) return;
  G.bio = Array.isArray(G.bio) ? G.bio : [];
  let age = Math.floor(18 + G.m / 12);
  G.bio.push({ y: YR(), age, r: rn(), t: title, d: detail });
  if (G.bio.length > 80) G.bio.shift();
}
/* 检测并自动解锁隐藏神通（凑齐前置双功法即时领悟可主动施放的神通） */
function checkHiddenUltimates() {
  if (!G || !Array.isArray(G.tc) || typeof HIDDEN_ULTIMATES === "undefined") return;
  HIDDEN_ULTIMATES.forEach((u) => {
    if (!T[u.id] || G.tc.includes(u.id)) return;
    if (u.minRealm && RT() < u.minRealm) return;
    let ok1 = u.req.every((t) => G.tc.includes(t));
    let ok2 = Array.isArray(u.altReq) && u.altReq.every((t) => G.tc.includes(t));
    if (ok1 || ok2) {
      G.tc.push(u.id);
      L(`【隐藏神通觉醒】融会贯通前置绝学后，你参透无上神通《${u.id}》，已可在战斗中主动施放！`, "g");
      addBio("神通觉醒", `融会两门绝学，自创领悟隐藏神通《${u.id}》。`);
    }
  });
}

/* 检测并解锁实战称号 */
function checkTitlesAndAwaken() {
  if (!G || typeof TITLES === "undefined") return;
  G.titles = Array.isArray(G.titles) ? G.titles : [];
  const unlockT = (name) => {
    if (!TITLES[name] || G.titles.includes(name)) return;
    G.titles.push(name);
    if (!G.curTitle) G.curTitle = name;
    L(`【称号解锁】声震九州！你获得实战称号「${name}」（${TITLES[name].d}）。`, "g");
    addBio("得获称号", `扬名修仙界，得授称号「${name}」。`);
  };
  if ((G.path === "剑修" && G.lv >= 8) || (G.f && G.f.sect && (G.sr || 0) >= 4)) unlockT("青云剑首");
  if (SL(G.ax) >= 4) unlockT("丹道宗师");
  if (SL(G.fx) >= 4) unlockT("器道宗师");
  if (G.rp && (G.rp.妖族 || 0) >= 40) unlockT("万妖之友");
  if ((G.k || 0) >= 30) unlockT("魔渊杀神");
  if (G.lv >= 28 || (G.tribCount || 0) >= 1) unlockT("九劫真君");
}

/* 后天特殊体质觉醒判定（支持自动机缘触发或角色面板手动引动） */
function canAwakenConsList() {
  if (!G || typeof AWAKENED_CONS === "undefined") return [];
  let res = [];
  if (G.con !== "混沌道体" && (G.lv >= 24 && G.s.悟性 >= 22 && G.s.道心 >= 20)) res.push("混沌道体");
  if (!conB("awk")) {
    if ((G.path === "剑修" && G.lv >= 12) || (G.k || 0) >= 25) res.push("先天剑体");
    if ((G.tribCount || 0) >= 1 || (/雷/.test(G.r) && G.lv >= 12)) res.push("九霄雷神体");
    if (SL(G.ax) >= 4 || (/火/.test(G.r) && G.lv >= 12)) res.push("凤凰涅槃体");
  }
  return res;
}

function tryAwakenConstitution(pref) {
  if (!G || typeof AWAKENED_CONS === "undefined") return null;
  let cands = canAwakenConsList();
  if (!cands.length) return null;
  let pickC = pref && cands.includes(pref) ? pref : cands[0];
  let info = AWAKENED_CONS[pickC];
  if (!info) return null;
  let oldCon = G.con;
  G.con = pickC;
  if (info.s) Object.entries(info.s).forEach(([k, v]) => { G.s[k] = (G.s[k] || 5) + v; });
  G.hp = HP();
  G.mp = MP();
  L(`【道体觉醒】周身天地灵气倒灌，你的「${oldCon}」蜕变觉醒为无上【${pickC}】！${info.d}`, "g");
  addBio("体质觉醒", `机缘圆满，由「${oldCon}」蜕变觉醒为【${pickC}】。`);
  return pickC;
}

/* 养成规划与新手指引：实时生成最有价值的 2~3 条修行建议 */
function getGrowthAdvice() {
  if (!G) return [];
  let list = [];
  if (G.lv % 4 === 3 && G.x >= NEED()) {
    let pct = typeof calcBtProb === "function" ? Math.round(calcBtProb() * 100) : 70;
    list.push({
      tag: "突破",
      txt: G.lv === 35 && !G.ascended ? `大乘圆满！前往「${SKY()}」踏飞升台可渡劫飞升上界` : `修为已满！可冲击瓶颈（当前成功率 ${pct}%）`,
      btn: G.lv === 35 ? "前往飞升" : "冲击瓶颈",
      fn: () => bt()
    });
  } else {
    let diff = Math.max(0, NEED() - G.x);
    list.push({
      tag: "修为",
      txt: `距下一重境界还差 ${fm(diff)} 点修为（当前 ${rn()}）`,
      btn: "闭关",
      fn: () => cult(12)
    });
  }
  // 检查背包是否有明显高于身上同部位的法器
  let better = (G.gear || []).find((g) => {
    let curEq = G.eq[g.s];
    return !curEq || g.v > curEq.v;
  });
  if (better) {
    list.push({
      tag: "换装",
      txt: `法器囊中有更强的「${better.n}」（威力${fm(better.v)}）可换装提升战力`,
      btn: "去查看",
      fn: () => { idt = { g: better.id }; tab = 2; ui(); }
    });
  }
  // 检查是否有功法满 Lv5 可突破
  let brkTech = (G.tc || []).find((t) => ML(t) >= 5 && !(G.tbk && G.tbk[t]));
  if (brkTech) {
    list.push({
      tag: "功法",
      txt: `《${brkTech}》已达 Lv${ML(brkTech)}，可在演武场突破【破军/灵动】分支`,
      btn: "去突破",
      fn: () => { tab = 4; ui(); }
    });
  }
  // 体质觉醒提醒
  let awk = canAwakenConsList();
  if (awk.length) {
    list.push({
      tag: "觉醒",
      txt: `大道契机已至，可后天觉醒【${awk[0]}】大幅强化资质！`,
      btn: "角色觉醒",
      fn: () => { tab = 1; ui(); }
    });
  }
  // 新手期指引
  if (G.m <= 12 && list.length < 3) {
    list.push({
      tag: "指引",
      txt: "初入仙途：可先打坐或闭关累积修为，外出采药炼丹与结识城中修士",
      btn: "历练",
      fn: () => adv()
    });
  }
  return list.slice(0, 3);
}

function checkPathUnlocks() {
  if (!G) return;
  let p = pathObj(), r = RT();
  (p.unlocks || []).forEach(([reqR, skName]) => {
    if (r >= reqR && T[skName] && !G.tc.includes(skName)) {
      G.tc.push(skName);
      L(`【流派传承】随着修为踏入${R[r]}，你领悟了${G.path}绝学《${skName}》！`, "g");
      addBio("领悟绝学", `晋入${rn()}后，参透${G.path}秘技《${skName}》。`);
    }
  });
  checkHiddenUltimates();
  checkTitlesAndAwaken();
}
function gx(x) {
  G.x += x;
  while (G.lv % 4 < 3 && G.x >= NEED()) {
    G.x -= NEED();
    G.lv++;
    L("【突破】你冲破瓶颈，晋入" + rn() + "。", "g");
    QH("onBreak", G.lv);
    checkPathUnlocks();
    G.hp = HP();
    G.mp = MP();
  }
  if (G.lv % 4 === 3 && G.x > NEED()) G.x = NEED();
}
function hurt(p) {
  G.hp -= Math.floor(HP() * p);
  if (G.hp <= 0) {
    G.hp = 1;
    G.m += 6;
    L("你险些殒命，勉强保住一线生机，养伤半年。", "r");
  }
}
function lt() {
  let p = Object.keys(T).filter((k) => !T[k].x && !T[k].path && !G.tc.includes(k) && T[k].r <= RT());
  if (!p.length) {
    G.g += 100;
    recordEcon("in", "奇遇折现", 100);
    return "（已无新法可学，改得灵石）";
  }
  let t = pick(p);
  G.tc.push(t);
  return "《" + t + "》";
}

/* 恢复自创宗门到 SECTS 注册表 */
function restoreCustomSect(cs) {
  if (!cs || !cs.name || !L_[cs.loc]) return;
  if (SECTS[cs.name]) return;
  SECTS[cs.name] = {
    name: cs.name,
    loc: cs.loc,
    custom: 1,
    rep: cs.rep || "正道",
    desc: cs.desc || `由当代掌门于${cs.loc}开创之新兴修仙大派。`,
    ranks: SECTS["青云宗"].ranks.map((r, i) => i === 7 ? Object.assign({}, r, { n: cs.title || (cs.name + "掌门") }) : Object.assign({}, r)),
    tre: SECTS["青云宗"].tre
  };
}

/* 状态初始化兜底 */
function v2init() {
  G.qs = G.qs || {}; G.lk = G.lk || {}; G.bc = G.bc || {}; G.gid = G.gid || 1;
  G.lb = G.lb || 0; G.xr = G.xr || 0; G.lc = G.lc || G.log.length; G.as = G.as || {};
  G.bio = Array.isArray(G.bio) ? G.bio : [];
  G.tbk = G.tbk || {};
  G.recipes = Array.isArray(G.recipes) ? G.recipes : [];
  G.econ = G.econ || { in: 0, out: 0, by: {} };
  G.econ.by = G.econ.by || {};
  G.orders = G.orders || { y: -1, loc: "", list: [] };
  G.shopStock = G.shopStock || { y: -1, loc: "", list: [] };
  if (!Number.isFinite(G.wSeed)) G.wSeed = 135792468;
  G.npcSim = G.npcSim || {};
  G.worldEvents = Array.isArray(G.worldEvents) ? G.worldEvents : [];
  G.worldHist = Array.isArray(G.worldHist) ? G.worldHist : [];
  G.weClaimed = G.weClaimed || {};
  G.weSeq = G.weSeq || 1;
  G.locMod = G.locMod && typeof G.locMod === "object" ? G.locMod : {};
  if (G.dayNight !== "深夜" && G.dayNight !== "白昼") G.dayNight = "白昼";
  if (G.customSect) restoreCustomSect(G.customSect);
  G.pets = Array.isArray(G.pets) ? G.pets : [];
  if (G.activePet == null && G.pets.length) G.activePet = G.pets[0].id;
  G.ascended = G.ascended ? 1 : 0;
  G.mainStory = G.mainStory && typeof G.mainStory === "object" ? G.mainStory : { vol: 1, done: {}, choices: {}, ended: null };
  G.titles = Array.isArray(G.titles) ? G.titles : [];
  G.killedNpcs = Array.isArray(G.killedNpcs) ? G.killedNpcs : [];
  if (!G.look && typeof HERO_LOOKS !== "undefined") G.look = pick(HERO_LOOKS);
  if (!G.logFilter) G.logFilter = "all";
  /* 为既有剑修存档补齐前期剑意爆发技《破云剑诀》，形成攒意→爆发闭环 */
  if (G.path === "剑修" && Array.isArray(G.tc) && T["破云剑诀"] && !G.tc.includes("破云剑诀")) {
    G.tc.push("破云剑诀");
  }
  G.tribCount = G.tribCount || 0;
  if (!G.path || !PATHS[G.path]) G.path = "剑修";
  checkHiddenUltimates();
  checkTitlesAndAwaken();
  capG();
  if (G.qs.fl && G.qs.fl.dao && !G.f.dao && !G.f.daoOff) G.f.dao = G.qs.fl.dao;
  [...G.gear, ...Object.values(G.eq)].forEach((g) => {
    if (!g) return;
    if (!g.id) g.id = G.gid++;
    if (!Array.isArray(g.af)) g.af = [];
  });
}

window.JT.Core.State = { HP, MP, AT, DF, NEED, NEEDL, IT, reincB, rootB, titleB, checkHiddenUltimates, checkTitlesAndAwaken, canAwakenConsList, tryAwakenConstitution, getGrowthAdvice, add, dec, nm, pr, mk, gg, ga, gx, hurt, lt, L, addBio, capG, v2init, checkPathUnlocks, activeTechCombos, passiveTechBon, activeGearSets, setBon, gearGemBon, rollAffixes, recordEcon, wRand, wRnd, wPick, wCh, restoreCustomSect };
