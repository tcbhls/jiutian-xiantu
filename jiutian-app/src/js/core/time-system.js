/* ==== js/core/time-system.js ==== */
/* 《九天仙途》时间推进系统：月份流转、三阶段动态世界事件、NPC演化驱动、寿元与离线汇总 */
const flStr = (x) => (typeof x === "string" ? x : x && typeof x === "object" && typeof x.text === "string" ? x.text : null);

/* 9 类三阶段动态世界事件模板 + 持久区域状态 + 天气/昼夜月相/四季法则 */
const WEATHERS = ["晴空万里", "灵雨绵绵", "九霄雷暴", "凛冽寒雪"];
const LOC_MOD_TPLS = {
  "灵脉枯竭": { n: "灵脉枯竭", cult: 0.8, oreBon: 1, d: "灵气淡薄(修炼-20%)，但古矿显露(采矿+1)" },
  "战火废墟": { n: "战火废墟", price: 1.15, ruinLoot: 1, d: "百业凋敝(物价+15%)，历练偶拾遗落兵甲" },
  "丹瘟弥漫": { n: "丹瘟弥漫", cult: 0.9, price: 1.1, d: "疫瘴横行(物价+10%，修炼-10%)，行医施药可积厚德" },
  "灵韵复苏": { n: "灵韵复苏", cult: 1.2, price: 0.9, d: "灵脉丰沛(修炼+20%)，商市九折惠及修士" }
};

function curSeason() {
  let m = (G ? G.m : 0) % 12;
  return m < 3 ? "春" : m < 6 ? "夏" : m < 9 ? "秋" : "冬";
}

function curWeather() {
  if (!G) return "晴空万里";
  let sea = curSeason();
  let h = (G.m * 13 + G.loc.length * 7 + ((G.wSeed || 1) % 31)) % 10;
  if (sea === "冬") return h < 5 ? "凛冽寒雪" : h < 8 ? "晴空万里" : "灵雨绵绵";
  if (sea === "夏") return h < 4 ? "九霄雷暴" : h < 8 ? "晴空万里" : "灵雨绵绵";
  if (sea === "春") return h < 5 ? "灵雨绵绵" : h < 9 ? "晴空万里" : "九霄雷暴";
  return h < 6 ? "晴空万里" : h < 8 ? "灵雨绵绵" : "九霄雷暴";
}

function curPhase() {
  if (!G) return "白昼";
  if (G.m % 3 === 0) return "月圆之夜";
  return G.dayNight === "深夜" ? "深夜" : "白昼";
}

function toggleDayNight(tgt) {
  if (!G) return;
  G.dayNight = tgt || (G.dayNight === "深夜" ? "白昼" : "深夜");
  L(`【时辰流转】你调息静候，天色渐转【${curPhase()}】。`, "mu");
  ui();
}

function applyLocMod(loc, key, months = 12) {
  if (!G || !loc || !LOC_MOD_TPLS[key]) return;
  G.locMod = G.locMod || {};
  G.locMod[loc] = Object.assign({ left: months }, LOC_MOD_TPLS[key]);
}

function curLocMod(loc) {
  if (!G || !G.locMod) return null;
  let m = G.locMod[loc || G.loc];
  return m && m.left > 0 ? m : null;
}

const WORLD_EVENT_TPLS = [
  { k: "tide", n: "灵气潮汐", zoneOnly: 0, s1: "地脉灵泉隐隐共振，灵气浓度渐涨", s2: "灵潮爆发！此地修炼速度提升 35%", s3: "灵潮缓缓退去，灵气归于平稳", cult: 1.35, action: "汲取灵潮精华" },
  { k: "beast", n: "妖兽攻城", zoneOnly: "city", s1: "荒野妖兽群蠢蠢欲动，城外兽吼频传", s2: "妖潮兵临城下，急需道友协防斩妖！", s3: "兽潮被诸修击退，城防重归安宁", action: "协防斩杀妖潮" },
  { k: "rift", n: "秘境开启", zoneOnly: 0, s1: "虚空裂缝闪烁微光，似有古界浮现", s2: "太古秘境入口彻底开启，宝光冲霄！", s3: "空间裂隙渐渐闭合，余威消散", action: "深入秘境夺宝" },
  { k: "treasure", n: "天材地宝现世", zoneOnly: 0, s1: "祥云瑞气笼罩山川，疑有神药矿脉将出", s2: "万年奇珍显世！当地采集收获额外增加", s3: "至宝已被各方高人取走，山林复归寻常", gather: 1, action: "争夺出世奇珍" },
  { k: "trib", n: "大能渡劫", zoneOnly: 0, s1: "九天劫云正在此地凝聚，压得人喘不过气", s2: "大能渡天劫引动大道共鸣！观礼可悟玄机", s3: "天劫散尽，道韵余波惠及百里修士", action: "观礼感悟天道" },
  { k: "sectWar", n: "宗门战争", zoneOnly: "city", s1: "正魔双方斥候频频交火，战云密布", s2: "宗门征战全面爆发！驰援前线可立战功", s3: "战事暂告段落，双方各自休养生息", action: "驰援宗门前线" },
  { k: "trade", n: "商路繁盛", zoneOnly: "city", s1: "四方商队云集此城，百货源源不断入市", s2: "千年商市大兴！本城坊市采购额外八八折", s3: "大商队陆续启程离去，物价恢复常态", price: 0.88, action: "协助护镖领赏" },
  { k: "summit", n: "修士盟会", zoneOnly: "city", s1: "名门天骄纷纷赴约，城中帖函四飞", s2: "九州论道盟会召开，高人齐聚共话长生！", s3: "盟会圆满落幕，各方英豪各自散去", action: "赴会论道交流" },
  { k: "demonRaid", n: "魔道入侵", zoneOnly: 0, s1: "血煞之气悄悄蔓延，巡山弟子连连失踪", s2: "血煞魔将率众来犯，正道亟需强援迎敌！", s3: "魔修被诛杀殆尽，地方重返太平", action: "诛杀魔道先锋" }
];

function awayTxt(kind, months) {
  let dur = months >= 12 && months % 12 === 0 ? months / 12 + "年" : months + "个月", p = FL("away", kind);
  if (!p) return "";
  let s = flStr(pick(p)) || "";
  return s.replace(/\{name\}/g, G.n).replace(/\{months\}/g, dur);
}

/* 生成一条新的动态世界事件（确定性随机源 wRand） */
function spawnWorldEvent() {
  if (!G) return null;
  G.worldEvents = Array.isArray(G.worldEvents) ? G.worldEvents : [];
  let tpl = wPick(WORLD_EVENT_TPLS);
  let locCands = Object.keys(L_).filter((k) => !L_[k].sect && !L_[k].immortal && (RT() >= (L_[k].lv >> 2) - 2) && (tpl.zoneOnly !== "city" || L_[k].shop > 0));
  if (!locCands.length) locCands = Object.keys(L_).filter((k) => !L_[k].sect && !L_[k].immortal && (tpl.zoneOnly !== "city" || L_[k].shop > 0));
  if (!locCands.length) locCands = ["青云镇"];
  let loc = wPick(locCands);
  let id = "we_" + (G.weSeq = (G.weSeq || 1) + 1);
  let evObj = {
    id,
    k: tpl.k,
    n: tpl.n,
    loc,
    stage: 1,
    left: 2 + wRnd(2),
    startY: YR(),
    desc: tpl.s1
  };
  G.worldEvents.push(evObj);
  L(`【天地异象·起】${loc}传出「${tpl.n}」预兆：${tpl.s1}。`, "mu");
  return evObj;
}

/* 每月推进动态世界事件的三阶段演进 */
function tickWorldEvents() {
  if (!G) return;
  G.worldEvents = Array.isArray(G.worldEvents) ? G.worldEvents : [];
  G.worldHist = Array.isArray(G.worldHist) ? G.worldHist : [];
  let keep = [];

  G.worldEvents.forEach((evObj) => {
    let tpl = WORLD_EVENT_TPLS.find((t) => t.k === evObj.k);
    if (!tpl) return;
    evObj.left--;
    if (evObj.left <= 0) {
      if (evObj.stage === 1) {
        evObj.stage = 2;
        evObj.left = 3 + wRnd(2);
        evObj.desc = tpl.s2;
        L(`【天下大势·承】${evObj.loc}的「${evObj.n}」全面爆发！${tpl.s2}`, "g");
        keep.push(evObj);
      } else if (evObj.stage === 2) {
        evObj.stage = 3;
        evObj.left = 1 + wRnd(2);
        evObj.desc = tpl.s3;
        keep.push(evObj);
      } else {
        G.worldHist.push({
          y: YR(),
          loc: evObj.loc,
          n: evObj.n,
          summary: `${evObj.startY}~${YR()}年，${evObj.loc}发生「${evObj.n}」，现已平息。`
        });
        if (G.worldHist.length > 50) G.worldHist.shift();
        if (!(G.weClaimed && G.weClaimed[evObj.id])) {
          let modKey = (evObj.k === "sectWar" || evObj.k === "demonRaid") ? "战火废墟" : evObj.k === "beast" ? "丹瘟弥漫" : "灵脉枯竭";
          applyLocMod(evObj.loc, modKey, 12);
          L(`【尘埃落定·余波】${evObj.loc}「${evObj.n}」虽已散去，却留下「${modKey}」之长期影响！`, "mu");
        } else {
          L(`【尘埃落定·结】${evObj.loc}「${evObj.n}」已成往事：${tpl.s3}。`, "mu");
        }
      }
    } else {
      keep.push(evObj);
    }
  });
  G.worldEvents = keep;

  /* 递减各地持久状态月数 */
  if (G.locMod && typeof G.locMod === "object") {
    Object.keys(G.locMod).forEach((lk) => {
      let lm = G.locMod[lk];
      if (!lm || lm.left == null) return delete G.locMod[lk];
      lm.left--;
      if (lm.left <= 0) delete G.locMod[lk];
    });
  }

  // 保证始终有 2~3 个活跃世界事件轮转，每年至少爆发多起大事
  if (G.worldEvents.length < 2 && wCh(0.45)) spawnWorldEvent();
  else if (G.worldEvents.length < 3 && wCh(0.18)) spawnWorldEvent();
}

function activeWorldEventsHere(loc) {
  if (!G || !Array.isArray(G.worldEvents)) return [];
  let target = loc || G.loc;
  return G.worldEvents.filter((evObj) => evObj.loc === target);
}

function worldCultMul() {
  let mul = 1;
  activeWorldEventsHere().forEach((evObj) => {
    if (evObj.stage === 2) {
      let tpl = WORLD_EVENT_TPLS.find((t) => t.k === evObj.k);
      if (tpl && tpl.cult) mul *= tpl.cult;
    }
  });
  let w = curWeather(), s = curSeason(), lm = curLocMod();
  if (w === "九霄雷暴" && /雷/.test(G.r)) mul *= 1.25;
  if (w === "灵雨绵绵" && /木|水/.test(G.r)) mul *= 1.15;
  if (s === "夏" && /火/.test(G.r)) mul *= 1.08;
  if (lm && lm.cult) mul *= lm.cult;
  return mul;
}

function worldPriceMul() {
  let mul = 1;
  activeWorldEventsHere().forEach((evObj) => {
    if (evObj.stage === 2) {
      let tpl = WORLD_EVENT_TPLS.find((t) => t.k === evObj.k);
      if (tpl && tpl.price) mul *= tpl.price;
    }
  });
  let lm = curLocMod();
  if (lm && lm.price) mul *= lm.price;
  return mul;
}

function worldGatherBon(isHerb) {
  let bon = 0;
  activeWorldEventsHere().forEach((evObj) => {
    if (evObj.stage === 2) {
      let tpl = WORLD_EVENT_TPLS.find((t) => t.k === evObj.k);
      if (tpl && tpl.gather) bon += tpl.gather;
    }
  });
  let w = curWeather(), s = curSeason(), lm = curLocMod();
  if (isHerb && w === "灵雨绵绵") bon += 1;
  if (!isHerb && s === "秋") bon += 1;
  if (!isHerb && lm && lm.oreBon) bon += lm.oreBon;
  return bon;
}

/* 玩家介入当地爆发期（第2阶段）的世界事件，每个事件限参与一次 */
function engageWorldEvent(evId) {
  if (!G || !Array.isArray(G.worldEvents)) return;
  let evObj = G.worldEvents.find((e) => e.id === evId);
  if (!evObj || evObj.loc !== G.loc) return;
  G.weClaimed = G.weClaimed || {};
  if (G.weClaimed[evObj.id]) {
    L(`你已参与并解决过本次【${evObj.n}】，不可重复领赏。`, "mu");
    return ui();
  }
  G.weClaimed[evObj.id] = 1;
  let t = tr0(), rwG = Math.floor((80 + t * 90) * 1.5 ** t), rwExp = Math.floor(NEED() * 0.22);
  G.g += rwG;
  if (typeof recordEcon === "function") recordEcon("in", "介入世界事件", rwG);
  gx(rwExp);
  let extraMsg = "";
  if (evObj.k === "beast" || evObj.k === "demonRaid") {
    G.rp.正道 += 8;
    extraMsg = "、正道声望+8";
    addBio("平定乱局", `在${G.loc}参与「${evObj.n}」，浴血斩敌护一方安宁。`);
    fight(`${evObj.n}·首领`, Math.max(2, LC().lv + 1), "n", 1.05, 1, 0, "world_ev");
    return;
  } else if (evObj.k === "treasure" || evObj.k === "rift") {
    add("h:" + t, 2);
    add("o:" + t, 2);
    extraMsg = `、${HB[t]}×2、${OR[t]}×2`;
  } else if (evObj.k === "trib") {
    G.s.悟性++;
    extraMsg = "、悟性+1";
  } else if (evObj.k === "sectWar" && G.f.sect) {
    G.sc += 60;
    G.st += 60;
    extraMsg = "、宗门贡献+60";
  } else {
    G.rp.正道 += 5;
    extraMsg = "、正道声望+5";
  }
  applyLocMod(evObj.loc, "灵韵复苏", 12);
  L(`【参与天下事】你在${G.loc}介入「${evObj.n}」，斩获灵石${fm(rwG)}、修为${fm(rwExp)}${extraMsg}！当地灵脉因此迎来一年「灵韵复苏」！`, "g");
  addBio("天下风波", `参与${G.loc}「${evObj.n}」，收获颇丰。`);
  ui();
}

function mon(mult) {
  G.m++;
  let daoBonus = pathB("cult") || 1;
  gx(NEED() / (30 + G.lv * 14) * ROOTS[G.r] * (1 + G.s.悟性 / 60) * LC().m * mult * (M().c || 1) * (1 + TR("cult")) * (G.f.dao ? 1.1 : 1) * zCult() * daoBonus * worldCultMul() * (0.8 + Math.random() * 0.4));
  G.hp = Math.min(HP(), G.hp + HP() * (G.r === "木灵根" ? 0.08 : 0.04));
  G.mp = Math.min(MP(), G.mp + MP() * 0.1);
  zTick();

  /* 驱动 NPC 自主演化、三阶段动态世界事件、宗门经营与洞府灵兽成长 */
  if (typeof tickNpcSimMonth === "function") tickNpcSimMonth();
  tickWorldEvents();
  if (typeof tickSectSimMonth === "function") tickSectSimMonth();
  if (typeof tickCaveAndPetMonth === "function") tickCaveAndPetMonth();

  if (G.m % 12 === 0) {
    if (G.ascended && G.mortalLegacy) {
      let incenseG = 1500 + RT() * 250;
      G.g += incenseG;
      recordEcon("in", "下界香火供奉", incenseG);
      L(`【下界香火】下界「${G.mortalLegacy.sect}」弟子跨界奉上香火灵石 ${fm(incenseG)}！`, "g");
    }
    if (typeof tickTianbangYear === "function") tickTianbangYear();
    let lovers = Object.keys(FEM_LOOKS).filter((id) => fv(id) >= 90 && !NDEAD(id));
    if (lovers.length && ch(0.45)) {
      let lid = pick(lovers), lName = (NPC[lid] && NPC[lid].n) || (EXTRA_FEMALES[lid] && EXTRA_FEMALES[lid].n);
      G.loverCall = { id: lid, name: lName, loc: npcLoc(lid) };
      L(`【红颜传音】${lName}发来传音：“我在${npcLoc(lid)}候着你，得空便来看看我。”`, "g");
    }
  }
  QH("onMonth");
  if (ch(0.012)) {
    let rm = flStr(pick(FL("传闻") || FL("rumors") || WN)) || pick(WN);
    L("【天下事】" + rm, "mu");
  }
  if (18 + G.m / 12 > LIFE[RT()] + (G.lb || 0)) return die("寿元耗尽，坐化于" + G.loc + "。");
  return 0;
}

function offlineCheck() {
  if (!G) return;
  if (G._futureSv > SCHEMA) L("【版本提示】载入了更高版本存档（v" + G._futureSv + "），已启用兼容保护避免覆盖未知数据。", "mu");
  if (!G.lastSeen) return;
  let mins = Math.floor((Date.now() - G.lastSeen) / 60000);
  if (mins < 5) return;
  let hrs = Math.floor(mins / 60), dur = hrs >= 24 ? Math.floor(hrs / 24) + "天" : hrs > 0 ? hrs + "小时" : mins + "分钟", mo = Math.max(1, Math.min(12, hrs || 1));
  let kind = Math.random() < 0.5 ? "历练" : "无事", line = awayTxt(kind, mo), gain = Math.floor(NEED() * Math.min(0.15, mins / 600));
  if (gain > 0 && G.lv % 4 < 3) gx(gain);
  G.awayCard = { title: "离线归来", sub: `阔别 ${dur}${gain > 0 ? " · 灵机微涌 +" + fm(gain) + "修为" : ""}`, line };
  L(`【离线归来】阔别${dur}归来。${line || ""}`, "g");
}

window.JT.Core.Time = { mon, awayTxt, offlineCheck, flStr, WEATHERS, LOC_MOD_TPLS, curSeason, curWeather, curPhase, toggleDayNight, applyLocMod, curLocMod, WORLD_EVENT_TPLS, spawnWorldEvent, tickWorldEvents, activeWorldEventsHere, worldCultMul, worldPriceMul, worldGatherBon, engageWorldEvent };
