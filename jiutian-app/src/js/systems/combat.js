/* ==== js/systems/combat.js ==== */
/* 《九天仙途》2.0 策略战斗系统：冷却、五行克制、状态效果、Boss两阶段、流派资源、功法分支与名宝特技 */
const AFX = ["狂暴", "坚甲", "吸血", "分身", "迅捷"];
const AFD = { 狂暴: "半血后攻势暴涨", 坚甲: "受到伤害降低三成", 吸血: "攻击回复自身气血", 分身: "每回合追加一次攻击", 迅捷: "有几率闪避你的攻击" };
const FX_NAME = { burn: "灼烧", poison: "中毒", bleed: "流血", break: "破甲", freeze: "冰冻", stun: "眩晕", mind: "心魔", shield: "护盾", dodge: "身法" };

/* 检查已穿戴装备是否包含特定名宝特技 */
function hasArtProc(proc) {
  if (!G || !G.eq) return false;
  return Object.values(G.eq).some((g) => g && g.u != null && ART[g.u] && ART[g.u].proc === proc);
}

/* 功法突破分支对耗灵、冷却与倍率的修正 */
function skillCost(name) {
  let d = T[name];
  if (!d) return 0;
  return G.tbk && G.tbk[name] === "b" ? Math.floor(d.c * 0.7) : d.c;
}
function skillCd(name) {
  let d = T[name];
  if (!d || !d.cd) return 0;
  return G.tbk && G.tbk[name] === "b" && d.cd >= 2 ? d.cd - 1 : d.cd;
}
function skillPower(name) {
  return G.tbk && G.tbk[name] === "a" ? 1.25 : 1;
}

/* 按名称/地域推断敌人五行属性（用于五行相克） */
function inferElem(n) {
  if (/火|炎|赤|丹|熔/.test(n)) return "火";
  if (/冰|水|海|寒|龙|蛟|汐/.test(n)) return "水";
  if (/木|藤|花|树|毒|草/.test(n)) return "木";
  if (/金|剑|傀|甲|刀|锐/.test(n)) return "金";
  if (/土|石|山|沙|猿|岩/.test(n)) return "土";
  return "无";
}

function fight(n, l, k, m = 1, b, bt, cb, o) {
  o = o || {};
  let K = k !== "n", hi = K || b || o.el || o.xr;
  let sc = hi ? 1 + Math.max(0, l - 6) * BAL.hp : 1;
  let ac_ = hi ? 1 + Math.max(0, l - 6) * BAL.at : 1;
  G.buff = 0;
  let e = {
    n, l, k, m, b, bt, cb, t: 0, elem: o.elem || inferElem(n),
    mh: Math.floor((26 + l * 38) * m * (b ? 1.65 : 1) * sc),
    at: (6 + l * 6.5) * m * (K ? 0.8 : 1) * (b ? 1.25 : 1) * ac_,
    df: (2 + l * 2.5) * m * Math.sqrt(sc),
    cds: {}, pFx: {}, eFx: {}, res: 0, pShield: 0, phase: 1
  };
  if (b && !K && !o.noBm) e.bm = 1;
  if (o.el) {
    e.af = o.el; e.el = 1;
    e.mh = Math.floor(e.mh * BAL.eh);
    e.at *= BAL.ea;
    if (o.el.includes("分身")) e.mh = Math.floor(e.mh * 1.3);
    e.n = "【精英·" + o.el.join("·") + "】" + n;
  }
  if (o.sp) e.sp = 1;
  if (o.tj) e.tj = o.tj;
  if (o.xr) e.xr = 1;
  if (o.skyBattle) e.skyBattle = 1;
  if (o.pk) { e.pk = 1; e.at *= 0.75; e.mh = Math.floor(e.mh * 0.85); }

  /* 开局护盾：阵修被动 + 混沌钟特技 + 天机演阵诀加成 */
  let initShRatio = (pathB("initShield") || 0) + (hasArtProc("bell") ? 0.2 : 0);
  if (initShRatio > 0) {
    let shMul = 1 + (passiveTechBon("shieldBon") || 0);
    e.pShield = Math.floor(HP() * initShRatio * shMul);
    e.pFx.shield = { t: 3, v: e.pShield };
  }

  G.e = e;
  e.hp = e.mh;
  zFight();
  L("遭遇" + (b ? "首领" : e.el ? "精英" : "") + "【" + e.n + "】（约" + R[Math.min(11, l >> 2)] + (e.elem !== "无" ? "·" + e.elem + "行" : "") + "）！" + (e.af ? "词缀：" + e.af.map((x) => x + "·" + AFD[x]).join("；") : "") + (e.bm ? "　首领具备三阶段机制与蓄力重击，注意控制打断！" : ""), "r");
  let t_ = e.b ? FXv({ enemy: e.n, loc: G.loc }, "combat", "BOSS登场") : e.el ? FXv({ enemy: e.n }, "combat", "精英登场") : e.k !== "n" ? FXv({}, "breakthrough", "天劫") : ch(0.25) ? FXv({ enemy: e.n }, "combat", "起手") : null;
  /* 人类修士/劫修敌人将通用妖兽文案中的“它”自动替换为“他” */
  if (t_ && /劫修|首领|少主|修士|弟子|长老|护法|魔将|魔修|剑客|散修|执事|掌柜|校尉|山贼|盗匪|追兵|统领|头目|真君|剑仙/.test(e.n)) {
    t_ = t_.replace(/它/g, "他");
  }
  if (t_) L(t_, "mu");
  ui();
}

const elAf = () => {
  let a = [pick(AFX)];
  if (RT() >= 3 && ch(0.5)) {
    let b = pick(AFX.filter((x) => x !== a[0]));
    a.push(b);
  }
  return a;
};

function elemMult(skElem, eElem) {
  if (!skElem || skElem === "无" || !eElem || eElem === "无") return 1;
  let rel = ELEM_REL[skElem];
  if (!rel) return 1;
  let boost = pathB("elemMult") || 1.3;
  if (rel.克 === eElem) return boost;
  if (rel.弱 === eElem) return 0.85;
  return 1;
}

function applySkillFx(sk, e) {
  if (!sk.fx) return;
  let f_ = sk.fx, id = f_.id;
  if (id === "cleanse") {
    let bad = ["burn", "poison", "bleed", "break"].filter((k) => e.pFx[k]);
    bad.slice(0, f_.val || 1).forEach((k) => delete e.pFx[k]);
    if (bad.length) L("清风拂体，驱散了负面状态（" + bad.slice(0, f_.val || 1).map((k) => FX_NAME[k]).join("、") + "）！", "g");
    return;
  }
  if (id === "shield") {
    let shMul = 1 + (passiveTechBon("shieldBon") || 0) + (typeof rootB === "function" ? rootB("shield") : 0);
    let sh = Math.floor(HP() * (f_.val || 0.25) * shMul);
    e.pShield = (e.pShield || 0) + sh;
    e.pFx.shield = { t: f_.turns || 2, v: e.pShield };
    L("护体灵盾升起，可抵御 " + fm(e.pShield) + " 点伤害！", "g");
    return;
  }
  if (id === "dodge") {
    e.pFx.dodge = { t: f_.turns || 2, v: f_.val || 0.25 };
    L("身法展开，闪避大幅提升！", "g");
    return;
  }
  if (id === "freeze" || id === "stun") {
    let ctrlHit = (f_.val || 0.5) + (typeof rootB === "function" ? rootB("ctrl") : 0);
    if (ch(ctrlHit)) {
      e.eFx[id] = { t: f_.turns || 1, v: 1 };
      if (e.ch) {
        e.ch = 0;
        L("【破招】" + FX_NAME[id] + "命中，直接打断了" + e.n + "的蓄力重击！", "g");
      } else L(e.n + "陷入【" + FX_NAME[id] + "】，下回合无法行动！", "g");
    }
    return;
  }
  e.eFx[id] = { t: f_.turns || 2, v: f_.val || 0.25 };
  L(e.n + "被施加【" + FX_NAME[id] + "】（持续" + (f_.turns || 2) + "回合）！", "g");
}

function tickTurnFx(e) {
  Object.keys(e.cds).forEach((k) => {
    if (e.cds[k] > 0) e.cds[k]--;
    if (e.cds[k] <= 0) delete e.cds[k];
  });
  ["burn", "poison", "bleed", "mind"].forEach((k) => {
    let fx = e.eFx[k];
    if (!fx) return;
    let fBon = k === "burn" && typeof rootB === "function" ? 1 + rootB("fire") : 1;
    let dmg = Math.max(1, Math.floor(AT() * (fx.v || 0.25) * fBon));
    e.hp -= dmg;
    fx.t--;
    L(`【${FX_NAME[k]}】对${e.n}造成 ${fm(dmg)} 点持续${k === "mind" ? "神魂" : ""}伤害。`, "g");
    if (fx.t <= 0) delete e.eFx[k];
  });
  ["break", "freeze", "stun"].forEach((k) => {
    if (e.eFx[k]) {
      e.eFx[k].t--;
      if (e.eFx[k].t <= 0) delete e.eFx[k];
    }
  });
  ["dodge", "shield"].forEach((k) => {
    if (e.pFx[k]) {
      e.pFx[k].t--;
      if (e.pFx[k].t <= 0) {
        if (k === "shield") e.pShield = 0;
        delete e.pFx[k];
      }
    }
  });
}

function ac(t, a, noUI) {
  let e = G.e;
  if (!e) return;
  let cc = (/雷/.test(G.r) ? 0.2 : 0.08) + TR("crit") + (pathB("crit") || 0) + (conB("crit") || 0) + SL(G.sn) * 0.004;
  let af = (x) => e.af && e.af.includes(x);
  let pMaxRes = pathObj().maxRes || 5;

  let hit = (m, tc, sk) => {
    if (af("迅捷") && ch(0.25) && !(sk && sk.elem === "金" && sk.resCost >= 4)) {
      L(e.n + "身形如电，避开了你的" + (tc ? a : "攻势") + "。", "r");
      return;
    }
    let eDf = e.df * (e.eFx.break ? Math.max(0.2, 1 - (e.eFx.break.v || 0.3)) : 1);
    if (hasArtProc("pierce")) eDf *= 0.65; /* 轩辕断刃：无视35%防御 */
    if (conB("pierceCon")) eDf *= (1 - conB("pierceCon")); /* 先天剑体：无视20%防御 */
    let em = sk ? elemMult(sk.elem, e.elem) : 1;
    let bloodRage = G.path === "魔修" ? 1 + Math.max(0, (1 - G.hp / HP()) * 0.45) : 1;
    let antiDem = (pathB("antiDemon") || 1) + (typeof titleB === "function" ? titleB("antiDemon") : 0);
    let demonMul = antiDem > 1 && /魔|鬼|血|尸|幽/.test(e.n) ? antiDem : 1;
    let execMul = hasArtProc("exec") && e.hp <= e.mh * 0.5 ? 1.25 : 1; /* 诛仙残剑：斩杀增伤 */

    /* 双灵根/称号/后天体质元素专精 + 跨系状态连携反应 */
    let elemSpec = 1;
    let comboTip = "";
    if (sk) {
      if ((sk.elem === "金" || sk.elem === "雷") && typeof rootB === "function") elemSpec += rootB("swordThunder");
      if (sk.elem === "金" && typeof titleB === "function") elemSpec += titleB("swordDmg");
      if (sk.elem === "雷") elemSpec += (conB("thunderCon") || 0);
      if (sk.elem === "火" && typeof rootB === "function") elemSpec += rootB("fire");

      if (sk.elem === "水" && e.eFx.freeze) { elemSpec *= 1.3; comboTip += "【寒霜连携!】"; }
      if (sk.elem === "雷" && (e.eFx.stun || e.eFx.burn)) { elemSpec *= 1.35; comboTip += "【感电超载!】"; }
      if (sk.elem === "火" && e.eFx.poison) { elemSpec *= 1.35; comboTip += "【烈焰毒爆!】"; }
      if (e.eFx.mind) { elemSpec *= 1.25; comboTip += "【心魔裂魂】"; }
    }

    let airMul = e.skyBattle && typeof swordFlightInfo === "function" ? 1 + swordFlightInfo().airAtk : 1;
    let eqGear = ["w", "a", "b"].map((k) => G.eq && G.eq[k]).filter(Boolean);
    let avgEqT = eqGear.length ? eqGear.reduce((s, g) => s + (g.t || 0), 0) / 3 : -1;
    let bossGearMul = (e.b && e.l >= 8 && (eqGear.length === 0 || avgEqT < (e.l >> 2) - 1)) ? 0.6 : 1;
    let d = Math.max(1, Math.floor(AT() * m * (1 + TR("dmg")) * em * elemSpec * bloodRage * demonMul * execMul * airMul * bossGearMul * (0.85 + Math.random() * 0.3) - eDf * 0.5));
    let c = ch(cc);
    if (c) d = Math.floor(d * 1.8);
    if (G.f.pet) d += Math.floor(AT() * 0.1);
    if (af("坚甲")) d = Math.floor(d * 0.7);
    e.hp -= d;
    let lsRate = TR("ls") + (pathB("ls") || 0);
    let ls = Math.floor(d * lsRate);
    if (ls) G.hp = Math.min(HP(), G.hp + ls);
    let elemTip = em > 1.05 ? "（五行克制!）" : em < 0.95 ? "（五行受阻）" : "";
    let gearWarn = bossGearMul < 1 ? "（未配齐同阶法器，威力受制）" : "";
    L((tc ? "你施展" + a : "你出手") + "，造成" + fm(d) + "点伤害" + elemTip + comboTip + gearWarn + (c ? "（暴击）" : "") + (ls ? "，吸血" + fm(ls) : "") + "。", "g");
    if (c) cbt("暴击", e, "g", 0.4);

    /* 名宝进攻特技触发 */
    if (e.hp > 0 && hasArtProc("combo") && ch(0.3)) {
      let cdmg = Math.max(1, Math.floor(d * 0.35));
      e.hp -= cdmg;
      L(`【青冥剑气】追斩而出，再造成 ${fm(cdmg)} 点剑气伤害！`, "g");
    }
    if (e.hp > 0 && hasArtProc("burn") && !e.eFx.burn) {
      e.eFx.burn = { t: 2, v: 0.25 };
      L(`【赤霄焚魂】赤焰附体，${e.n}陷入灼烧！`, "g");
    }
    if (e.hp > 0 && hasArtProc("shatter") && ch(0.15)) {
      e.eFx.break = { t: 2, v: 0.3 };
      L(`【锻天破甲】巨力震碎了${e.n}护体防线！`, "g");
    }
    zHit();
  };

  if (t === "a") {
    e.res = Math.min(pMaxRes, e.res + 1);
    hit(1, 0, null);
  } else if (t === "t") {
    let d = T[a], ml = ML(a);
    let costMp = skillCost(a), cdTurns = skillCd(a), pwrMul = skillPower(a);
    if (!d || d.cat === "心法") return;
    if ((e.cds[a] || 0) > 0) return L(a + "冷却中（余" + e.cds[a] + "回合）。", "r"), noUI ? 0 : ui();
    if (d.resCost && (e.res || 0) < d.resCost) return L(`${pathObj().res}不足（需${d.resCost}，当前${e.res}）。`, "r"), noUI ? 0 : ui();
    if (d.bloodCost) {
      let bc = Math.floor(G.hp * d.bloodCost);
      if (G.hp <= bc + 1) return L("气血不足，无法燃血施术！", "r"), noUI ? 0 : ui();
      G.hp -= bc;
      L(`燃烧 ${fm(bc)} 气血催动魔功！`, "r");
    }
    G.mp -= costMp;
    if (d.resCost) e.res -= d.resCost;
    if (d.resGain) e.res = Math.min(pMaxRes, e.res + d.resGain);
    if (cdTurns) e.cds[a] = cdTurns + 1;
    G.tm[a] = (G.tm[a] || 0) + 1;
    if (d.m) {
      hit(d.m * (1 + 0.08 * ml) * pwrMul, 1, d);
      if (d.h) {
        let alchBon = (hasArtProc("alchemy") ? 1.15 : 1) + (typeof rootB === "function" ? rootB("heal") : 0);
        G.hp = Math.min(HP(), G.hp + HP() * d.h * (1 + 0.08 * ml) * pwrMul * alchBon);
        L(`${a}余韵回涌，回复自身气血！`, "g");
      }
      if (e.hp > 0) applySkillFx(d, e);
    } else if (d.h) {
      let alchBon = (hasArtProc("alchemy") ? 1.15 : 1) + (typeof rootB === "function" ? rootB("heal") : 0);
      G.hp = Math.min(HP(), G.hp + HP() * d.h * (1 + 0.08 * ml) * pwrMul * alchBon);
      L("你施展" + a + "，伤势渐复。", "g");
      applySkillFx(d, e);
    } else if (d.b) {
      G.buff = 3;
      L("护体神通展开！", "g");
      applySkillFx(d, e);
    } else {
      G.e = null;
      L("你燃血遁走，脱离战斗。");
      fEnd(e, 0, 1);
      if (!noUI) ui();
      return;
    }
  } else if (t === "z") {
    if (zUse()) { fEnd(e, 0, 1); return; }
  } else if (t === "p") {
    let k = hk();
    dec(k);
    let mul = (pathB("pill") || 1) + setBon("pill") + (hasArtProc("alchemy") ? 0.15 : 0);
    G.hp = Math.min(HP(), G.hp + HP() * 0.5 * mul);
    if (G.path === "丹修") e.res = Math.min(pMaxRes, e.res + 2);
    L("服下" + nm(k) + "，气血回涌" + (mul > 1 ? "（药效增幅！）" : "") + "。", "g");
  } else if (!ch((!e.b && (G.lv >> 2) <= 1 && e.l >= G.lv + 3) ? 0.9 : (e.b || e.el ? 0.35 : 0.5))) {
    L("逃跑失败！", "r");
  } else {
    G.e = null;
    L("你成功遁走。");
    cbt("逃跑", e, "mu", 0.6);
    fEnd(e, 0, 1);
    if (!noUI) ui();
    return;
  }

  if (e.hp <= 0) return win();
  petAssist(e);
  if (e.hp <= 0) return win();
  asst(e);
  if (e.hp <= 0) return win();

  tickTurnFx(e);
  if (e.hp <= 0) return win();

  ePhase(e);

  /* 续航名宝特技 */
  let mpGain = MP() * (0.04 + (hasArtProc("mana") ? 0.05 : 0) + (hasArtProc("balance") ? 0.03 : 0));
  G.mp = Math.min(MP(), G.mp + mpGain);
  if (G.hp > 0 && hasArtProc("balance")) G.hp = Math.min(HP(), G.hp + Math.floor(HP() * 0.03));

  /* 昆仑镜特技 / 凤凰涅槃体：致命伤回溯或浴火重生保命 */
  if (G.hp <= 0 && !e.nirvanaUsed && conB("nirvana")) {
    e.nirvanaUsed = 1;
    G.hp = Math.max(1, Math.floor(HP() * conB("nirvana")));
    ["burn", "poison", "bleed", "break"].forEach((k) => delete e.pFx[k]);
    L("🔥【凤凰涅槃体】真凤虚影冲霄而起！你在绝境中浴火重生，回复三成半气血并涤荡负面状态！", "g");
  }
  if (G.hp <= 0 && !e.mirRevive && hasArtProc("revive")) {
    e.mirRevive = 1;
    G.hp = Math.max(1, Math.floor(HP() * 0.3));
    L("【昆仑镜·时空回溯】致命一击被昆仑镜倒转时空抹去，你保住性命并回复三成气血！", "g");
  }
  if (G.hp <= 0) return lose();
  if (!noUI) ui();
}

/* 灵兽助战：严格每回合至多触发一次（e.petTurn 锁），防止重复触发或无限连击 */
function petAssist(e) {
  if (!G || !e || e.hp <= 0 || e.petTurn === e.t) return;
  let ap = typeof activePetObj === "function" ? activePetObj() : null;
  if (!ap || (ap.life || 0) <= 0) return;
  e.petTurn = e.t;
  let spInfo = typeof PET_SPECIES !== "undefined" && PET_SPECIES[ap.sp] ? PET_SPECIES[ap.sp] : null;
  let mult = (0.25 + (ap.stage || 1) * 0.15 + (ap.lv || 1) * 0.03 + (ap.intimacy || 50) * 0.002) * (1 + (typeof titleB === "function" ? titleB("petDmg") : 0));
  let dmg = Math.max(1, Math.floor(AT() * mult - e.df * 0.25));
  e.hp -= dmg;
  let skMsg = "";
  if (spInfo && ch(0.45 + (ap.stage || 1) * 0.1)) {
    if (spInfo.sk === "burn") { e.eFx.burn = { t: 2, v: 0.2 }; skMsg = `，附带【${spInfo.skN}】灼烧！`; }
    else if (spInfo.sk === "heal") { let h = Math.floor(HP() * 0.12); G.hp = Math.min(HP(), G.hp + h); skMsg = `，施展【${spInfo.skN}】为你回复${fm(h)}气血！`; }
    else if (spInfo.sk === "shield") { let sh = Math.floor(HP() * 0.15); e.pShield = (e.pShield || 0) + sh; e.pFx.shield = { t: 2, v: e.pShield }; skMsg = `，催动【${spInfo.skN}】生成${fm(sh)}护盾！`; }
    else if (spInfo.sk === "break") { e.eFx.break = { t: 2, v: 0.3 }; skMsg = `，【${spInfo.skN}】撕裂敌方护甲！`; }
    else if (spInfo.sk === "stun") { e.eFx.stun = { t: 1, v: 1 }; if (e.ch) e.ch = 0; skMsg = `，【${spInfo.skN}】震晕对手！`; }
    else if (spInfo.sk === "pierce") { let h = Math.floor(dmg * 0.5); G.hp = Math.min(HP(), G.hp + h); skMsg = `，【${spInfo.skN}】反哺${fm(h)}气血！`; }
  }
  L(`【灵兽助战·${ap.n}】造成 ${fm(dmg)} 点伤害${skMsg}`, "g");
}

function fEnd(e, won, fled) {
  if (e.cb && e.cb.startsWith("q:")) QH("onFight", e.cb.slice(2), won, e);
}

function ePhase(e) {
  e.t++;
  let af = (x) => e.af && e.af.includes(x), sh = e.z === "sx" || G.buff > 0;
  if (e.eFx.freeze || e.eFx.stun) {
    L(`${e.n}受控无法动弹！`, "g");
    G.buff = Math.max(0, G.buff - 1);
    return;
  }
  if (e.z === "sx" && !e.sh && G.hp < HP() * 0.3) {
    e.sh = 1;
    let h = Math.floor(HP() * (0.2 + 0.02 * e.zl));
    G.hp += h;
    L("四象虚影浮现，护住你的心脉，气血回复" + fm(h) + "。", "g");
  }
  if (e.k !== "n" && e.tj === "火") {
    let d = Math.floor(HP() * 0.04 * (e.z === "jg" ? 0.5 : 1));
    G.hp -= d;
    L("劫火灼身，你损失" + fm(d) + "气血。", "r");
  }
  if (e.tr > 0) {
    e.tr--;
    if (e.ch) {
      e.ch = 0;
      L("困阵锁住" + e.n + "，蓄力被打断，元气大伤！", "g");
      e.hp -= Math.floor(e.mh * 0.05);
    } else L(e.n + "被困阵锁住，动弹不得。", "g");
    return;
  }

  if (e.bm && e.phase === 1 && e.hp <= e.mh * 0.6) {
    e.phase = 2;
    e.at *= 1.15;
    L(`⚠ 【Boss 二阶段·法相狂暴】${e.n}气血跌破六成，周身法相苏醒，攻势增强！`, "r");
  }
  if (e.bm && e.phase < 3 && e.hp <= e.mh * 0.25) {
    e.phase = 3;
    e.at *= 1.1;
    let ultDmg = Math.max(1, Math.floor(HP() * 0.12 * (sh ? 0.5 : 1) * (1 - zDef())));
    if (e.pShield > 0) {
      let ab = Math.min(e.pShield, ultDmg);
      e.pShield -= ab;
      ultDmg -= ab;
      if (e.pFx.shield) e.pFx.shield.v = e.pShield;
      if (e.pShield <= 0) delete e.pFx.shield;
    }
    if (ultDmg > 0) G.hp -= ultDmg;
    L(`🔥 【Boss 三阶段·终极奥义】${e.n}濒死反扑，倾力施展灭世绝招震碎天地，对你造成 ${fm(ultDmg)} 点威压冲击！`, "r");
    return;
  }

  let dm = 1, tx = e.n + "反击";
  if (e.ch) {
    e.ch = 0;
    dm = (e.phase === 3 ? 2.8 : e.phase === 2 ? 2.5 : 2.2) * (sh ? 0.5 : 1);
    tx = e.n + "蓄力已满，轰出重击";
  } else if (e.bm && e.t % 3 === 0) {
    e.ch = 1;
    L("⚠ " + e.n + "开始蓄力，气机锁定了你！（下回合重击：眩晕/冰冻/困龙阵可打断，护盾/四象阵可减半）", "r");
    return;
  }
  if (!e.bm && af("狂暴") && e.hp < e.mh * 0.5 && !e.en) {
    e.en = 1;
    e.at *= 1.3;
    L(e.n + "陷入狂怒，攻势暴涨！", "r");
  }
  if (e.bm && e.t % 5 === 4) {
    let d = Math.floor(HP() * (e.phase === 3 ? 0.16 : e.phase === 2 ? 0.14 : 0.1) * (e.z === "sx" || e.z === "jg" ? 0.5 : 1));
    G.hp -= d;
    L(e.n + "展开法域，你受到" + fm(d) + "点伤害（无视防御）。", "r");
  }

  let one = (k) => {
    let dgRate = TR("dodge") + (e.pFx.dodge ? e.pFx.dodge.v : 0) + (e.skyBattle && typeof swordFlightInfo === "function" ? swordFlightInfo().airDodge : 0) + SL(G.sn) * 0.003;
    if (ch(dgRate)) {
      L("你身形一晃，避开了" + e.n + "的攻击。", "g");
      cbt("闪避", e, "g", 0.4);
      if (hasArtProc("blink")) {
        G.hp = Math.min(HP(), G.hp + Math.floor(HP() * 0.1));
        G.mp = Math.min(MP(), G.mp + Math.floor(MP() * 0.1));
        L("【御风行】九霄云纱掠影闪避，气血与灵力各自回复一成！", "g");
      }
      return;
    }
    let d = Math.max(1, Math.floor(e.at * k * (0.8 + Math.random() * 0.4) - DF() * 0.6));
    d = Math.floor(d * (1 - Math.min(0.65, TR("def") + (pathB("def") || 0))) * (1 - zDef()));
    if (e.k !== "n" && conB("tribRed")) d = Math.floor(d * (1 - conB("tribRed")));
    if (e.tj === "心魔") d = Math.floor(d * Math.max(0.5, 1.4 - G.s.道心 / 40));
    if (G.buff > 0) d = Math.floor(d * 0.4);
    if (e.pShield > 0) {
      let ab = Math.min(e.pShield, d);
      e.pShield -= ab;
      d -= ab;
      if (e.pFx.shield) e.pFx.shield.v = e.pShield;
      if (e.pShield <= 0) delete e.pFx.shield;
      if (ab > 0) L(`护盾抵消了 ${fm(ab)} 点伤害。`, "mu");
    }
    if (d > 0) {
      G.hp -= d;
      L(tx + "，你受到" + fm(d) + "点伤害。", "r");
      if (G.path === "体修") e.res = Math.min(pathObj().maxRes, e.res + 1);
      if (hasArtProc("thorns")) {
        let ref = Math.max(1, Math.floor(d * 0.25));
        e.hp -= ref;
        L(`【玄武反震】甲光震荡，反弹 ${fm(ref)} 点伤害！`, "g");
      }
      if (hasArtProc("chill") && !e.eFx.freeze && ch(0.25)) {
        e.eFx.freeze = { t: 1, v: 1 };
        L(`【天蚕寒霜】寒气顺兵刃反噬，${e.n}被冰冻一回合！`, "g");
      }
    }
    if (af("吸血") && d > 0) {
      let h = Math.floor(d * 0.3);
      e.hp = Math.min(e.mh, e.hp + h);
      L(e.n + "吸取精血，回复" + fm(h) + "。", "r");
    }
  };
  one(dm);
  if (G.hp > 0 && G.hp < HP() * 0.3 && !e.lw) {
    e.lw = 1;
    cbt("受伤", e, "r", 1);
  }
  if (af("分身") && G.hp > 0) {
    tx = e.n + "的分身扑来";
    one(0.5);
  } else if (/剑魔/.test(e.n) && G.hp > 0 && ch(0.35)) {
    tx = e.n + "的顺势反击剑气";
    one(0.55);
  }
  if (/天狐|魅/.test(e.n) && G.hp > 0 && ch(0.3)) {
    let mpLost = Math.floor(MP() * 0.1);
    G.mp = Math.max(0, G.mp - mpLost);
    L(`${e.n}施展幻术惑心，你的神识震荡，灵力损折 ${fm(mpLost)}！`, "r");
  }
  if (/血煞|魔君/.test(e.n) && G.hp > 0 && ch(0.35)) {
    let drain = Math.floor(HP() * 0.06);
    G.hp -= drain;
    e.hp = Math.min(e.mh, e.hp + drain);
    L(`${e.n}催动嗜血魔功，吸取你 ${fm(drain)} 点气血！`, "r");
  }
  G.buff = Math.max(0, G.buff - 1);
}

/* 智能自动战斗：优先解危回血、破招打断蓄力、释放冷却就绪的高效流派技，跳过纯被动心法 */
function autoFight() {
  if (!G || !G.e) return;
  let isBoss = !!G.e.bm;
  let rounds = 0, maxR = isBoss ? 3 : 45;
  let logStart = G.log.length;
  while (G.e && rounds < maxR) {
    rounds++;
    let e = G.e, acted = false;
    if (G.hp < HP() * 0.35) {
      if (hk()) { ac("p", null, true); acted = true; }
      else {
        let hSk = G.tc.find((t) => {
          let d = T[t];
          return d && d.cat !== "心法" && d.h && !e.cds[t] && G.mp >= skillCost(t) && (!d.resCost || e.res >= d.resCost);
        });
        if (hSk) { ac("t", hSk, true); acted = true; }
      }
    }
    if (!acted && e.ch) {
      let ccSk = G.tc.find((t) => {
        let d = T[t];
        return d && d.cat !== "心法" && d.fx && (d.fx.id === "stun" || d.fx.id === "freeze") && !e.cds[t] && G.mp >= skillCost(t) && (!d.resCost || e.res >= d.resCost);
      });
      if (ccSk) { ac("t", ccSk, true); acted = true; }
    }
    if (!acted) {
      let cands = G.tc.filter((t) => {
        let d = T[t];
        if (!d || d.cat === "心法" || !d.m || d.x) return false;
        if ((e.cds[t] || 0) > 0) return false;
        if (G.mp < skillCost(t)) return false;
        if (d.resCost && e.res < d.resCost) return false;
        if (d.bloodCost && G.hp <= Math.floor(G.hp * d.bloodCost) + 5) return false;
        return true;
      }).sort((a, b) => (T[b].m * (1 + 0.08 * ML(b)) * skillPower(b)) - (T[a].m * (1 + 0.08 * ML(a)) * skillPower(a)));
      if (cands.length) { ac("t", cands[0], true); acted = true; }
    }
    if (!acted) ac("a", null, true);
    if (!G || !G.e) break;
  }
  /* 若自动战已结束并弹出结果卡，附带关键回合战报摘要，避免玩家不知胜负过程 */
  if (G && !G.e && G.resultCard) {
    let recap = G.log.slice(logStart).map((x) => x[0]).filter((t) => /伤害|暴击|闪避|施展|回春|护盾|破招|击败|战败/.test(t)).slice(-4);
    if (recap.length) {
      G.resultCard.rewards = (G.resultCard.rewards || []).concat([`自动战历时 ${rounds} 回合，末段战况：`].concat(recap.map((x) => "· " + x)));
    }
  }
  if (G && G.e) L(isBoss ? "首领战已自动进行 3 回合，请手动破招/防御！" : ("自动战斗已进行" + rounds + "回合，仍未结束。"), isBoss ? "r" : "mu");
  ui();
}

function winX(e) {
  if (e.cb === "pr") { rkUp(); return 1; }
  if (e.cb && e.cb.startsWith("spar:")) {
    G.hp = Math.max(G.hp, Math.floor(HP() * 0.3));
    let sid = e.cb.slice(5), n = NPC[sid];
    if (n && typeof n.w === "function") n.w("spar");
    else {
      if (n) { af(sid, 5); L(`【切磋胜出】你与${n.n}切磋论武胜出，双方不打不相识（好感+5）。`, "g"); }
    }
    ui();
    return 1;
  }
  if (e.cb && e.cb.startsWith("tw:")) {
    let fl = +e.cb.slice(3), t = Math.min(8, (fl - 1) >> 3), first = fl > (G.tw || 0);
    let g = Math.floor((15 + fl * 4) * 1.45 ** t * (fl % 10 === 0 ? 2.5 : 1) * (first ? 1 : 0.35));
    let x = Math.floor(NEED() * (fl % 10 === 0 ? 0.2 : 0.05) * (first ? 1 : 0.2));
    if (first) G.tw = fl;
    G.g += g;
    recordEcon("in", "镇妖塔奖励", g);
    gx(x);
    let got = [];
    if (first && fl % 10 === 0) {
      add("d:破境:" + t, 1);
      got.push(NUM[t] + "阶破境丹");
      if (ch(0.4)) { let n = ga(t); if (n) got.push("名宝【" + n + "】"); }
    }
    L("【镇妖塔】斩杀第" + fl + "层" + e.n + "，得灵石" + fm(g) + "、修为" + fm(x) + (got.length ? "、" + got.join("、") : "") + "。" + (first && fl % 10 === 0 ? " 镇妖塔威强化，永久气血与攻击+" + (Math.floor(fl / 10) * 2) + "%！" : ""), "g");
    fEnd(e, 1);
    QH("onKill", { n: e.n, l: e.l, b: e.b, el: e.el });
    ui();
    return 1;
  }
  if (e.cb && e.cb.startsWith("tb2:")) {
    let [, rs, tid] = e.cb.split(":");
    rs = +rs;
    ensureTianbang();
    let item = (G.tbr[rs] || []).find((x) => x.id === tid), first = item && !item.beaten;
    if (item) item.beaten = 1;
    let g = Math.floor((35 + e.l * 12) * 1.55 ** tr(e.l) * (first ? 1 : 0.3));
    let x = Math.floor(NEED() * (first ? 0.1 : 0.02));
    if (first) G.rp.正道 += 3;
    G.g += g;
    recordEcon("in", "天榜切磋赏金", g);
    gx(x);
    G.hp = Math.max(G.hp, Math.floor(HP() * 0.35));
    L(`【${R[rs]}天榜】你击败了「${e.n}」，得灵石${fm(g)}、修为${fm(x)}${first ? "（排名上升，声望+3）" : ""}。`, "g");
    fEnd(e, 1);
    ui();
    return 1;
  }
  if (e.cb && e.cb.startsWith("dgn:")) {
    if (typeof onDungeonFightWin === "function") onDungeonFightWin(e);
    return 1;
  }
  if (e.cb && e.cb.startsWith("swar:")) {
    if (typeof onSectWarWin === "function") onSectWarWin(e.cb.slice(5));
    return 1;
  }
  if (e.cb && e.cb.startsWith("sdef:")) {
    if (typeof onSectDefWin === "function") onSectDefWin(e.cb.slice(5));
    return 1;
  }
  if (e.cb && e.cb.startsWith("killnpc:")) {
    let nid = e.cb.slice(8), N = NPC[nid];
    G.qs = G.qs || {}; G.qs.dead = G.qs.dead || {}; G.qs.dead[nid] = 1;
    if (G.npcSim && G.npcSim[nid]) G.npcSim[nid].st = "已故";
    G.killedNpcs = G.killedNpcs || [];
    if (N && !G.killedNpcs.includes(N.n)) G.killedNpcs.push(N.n);
    G.rp.魔道 = (G.rp.魔道 || 0) + 15;
    L(`【宿敌陨落·因果改写】你亲手斩杀了「${N ? N.n : nid}」，九州各方震怖，主线后续因果已悄然改写！`, "r");
    addBio("斩杀宿敌", `亲手格杀重要修士「${N ? N.n : nid}」，改写天地因果。`);
    ui();
    return 1;
  }
  if (e.cb && e.cb.startsWith("killhusb:")) {
    let parts = e.cb.split(":"), wid = parts[1], mode = parts[2] || "open";
    let res = window.JT_FEM_MIND ? window.JT_FEM_MIND.onHusbandKilled(wid, mode === "clean") : { discovered: true, msg: "你斩杀了她的丈夫。" };
    let N = NPC[wid], wName = (N && N.n) || "她";
    if (mode === "front_force" && window.JT_FEM_MIND) {
      let fRes = window.JT_FEM_MIND.recordForceOutcome(wid, true);
      cur = {
        t: `【血染内室·当面强夺】<br>你一剑斩落了暴怒护妻的丈夫，鲜血溅在窗纸上。${wName}浑身筛糠般抖成一团，眼睁睁看着你踩过血泊朝她走来……<br><br><small class="r">${fRes.summary}</small>`,
        c: [["收手离开", () => {}]]
      };
    } else {
      cur = {
        t: `【${res.discovered ? "血色真相" : "暗度陈仓"}】<br>${res.msg}`,
        c: [
          ["去拜访" + wName, () => { dg = nRoot(wid); }],
          ["离开", () => {}]
        ]
      };
    }
    ui();
    return 1;
  }
  if (e.cb && e.cb.startsWith("story_v")) {
    if (typeof onStoryBossWin === "function") onStoryBossWin(+e.cb.slice(7));
    return 1;
  }
  return 0;
}

function winY(e) {
  let c = e.cb;
  if (!c) return;
  if (c === "st") L("巡山有功，宗门贡献+" + scG(2.5) + "。", "g");
  else if (c === "sq" && G.sq) {
    G.sc += G.sq.rw;
    G.st += G.sq.rw;
    G.g += G.sq.rw * 5;
    recordEcon("in", "宗门外派酬金", G.sq.rw * 5);
    G.rp.正道 += 3;
    L("外派任务完成，宗门贡献+" + G.sq.rw + "，另得灵石" + fm(G.sq.rw * 5) + "。", "g");
    G.sq = null;
  } else if (c.startsWith("npc:")) {
    let [, id, t] = c.split(":");
    let n = NPC[id];
    if (n && typeof n.w === "function") n.w(t);
  }
}

function win() {
  let e = G.e;
  G.e = null;
  G.k++;
  if (hasArtProc("soul")) {
    G.hp = Math.min(HP(), G.hp + Math.floor(HP() * 0.2));
    G.mp = Math.min(MP(), G.mp + Math.floor(MP() * 0.2));
    L("【噬魂夺魄】噬魂幡吞噬残魂，气血与灵力回复二成！", "g");
  }
  if (G.natalId) {
    let ng = gId(G.natalId);
    if (ng && G.k % 5 === 0) {
      ng.v = Math.floor(ng.v * 1.03) + 2;
      L(`【本命法宝】「${ng.n}」吞噬敌魂煞气，威力提升至 ${fm(ng.v)}！`, "g");
    }
  }
  if (winX(e)) return;
  if (e.k === "t") {
    G.lv = Math.min(G.ascended ? 47 : 35, G.lv + 1);
    G.x = 0;
    G.hp = HP();
    G.mp = MP();
    G.tribCount = (G.tribCount || 0) + 1;
    L("【渡劫】" + (e.tj || "雷") + "劫散去，你晋入" + rn() + "！", "g");
    addBio("渡劫飞跃", `渡过${e.tj || "雷"}劫，晋入${rn()}。`);
    QH("onBreak", G.lv);
    checkPathUnlocks();
    if (typeof tryAwakenConstitution === "function" && ch(0.5)) tryAwakenConstitution("九霄雷神体");
  } else if (e.k === "a") {
    G.ascended = 1;
    G.lv = 36;
    G.x = 0;
    G.loc = "南天仙门";
    G.hp = HP();
    G.mp = MP();
    G.tribCount = (G.tribCount || 0) + 1;
    G.mortalLegacy = { sect: G.f && G.f.sect ? G.sectName : "下界道统", cave: G.df ? G.df.loc : "青云故地", year: YR() };
    L("【白日飞升】九九飞升雷劫尽散，天门轰然洞开！你正式踏入上界仙域【南天仙门】，证得人仙初期之境！", "g");
    addBio("白日飞升", `于昆仑天墟渡尽九九雷劫，飞升仙界「南天仙门」，下界${G.mortalLegacy.sect}香火延绵。`);
    QH("onBreak", G.lv);
    checkPathUnlocks();
    dg = nd("<b>★ 白日飞升 · 踏入仙界</b><br>九重天门洞开，仙灵之气如天河倒灌！你已抵达上界【南天仙门】，开启人仙、真仙、金仙之全新仙途；你留在下界的道统与洞府将继续每年为你奉上香火灵石！");
    return ui();
  } else {
    let l = e.l, t = tr(l), b = e.b ? 2.2 : e.el ? 1.7 : 1;
    let isRepeatBoss = e.cb === "rb" && G.bcCount && G.bcCount[G.loc] > 0;
    let repMul = isRepeatBoss ? 0.3 : 1;
    let g = Math.floor((14 + l * 8) * BAL.gb ** t * (0.5 + Math.random()) * b * (e.xr ? 3 : 1) * repMul);
    let x = Math.floor(Math.min(NEED() * (e.xr ? 5 : 3), NEEDL(l) * 0.05 * b * (e.xr ? 2 : 1)) * repMul), got = [];
    G.g += g;
    recordEcon("in", "战斗缴获", g);
    gx(x);
    if (e.sp) { L("切磋结束，你略胜一筹。", "g"); fEnd(e, 1); return ui(); }
    if (ch(0.35 * b)) { add("h:" + t); got.push(HB[t]); }
    if (ch(0.3 * b)) { add("o:" + t); got.push(OR[t]); }
    if (ch(0.45 * b) || e.el) { add("c:" + t); got.push(NUM[t] + "阶妖丹"); }
    if (ch(0.1 * b)) { let p = pick(["培元", "回春"]); add("d:" + p + ":" + t); got.push(NUM[t] + "阶" + p + "丹"); }
    if (e.el && ch(0.35)) got.push(gg(t, Math.max(1, rq(2))));
    else if (ch(0.07 * b)) got.push(gg(t, rq(b)));
    if (e.b) {
      got.push(gg(t, Math.max(2, rq(3))));
      if (ch(0.5)) { add("d:破境:" + t); got.push(NUM[t] + "阶破境丹"); }
      if (ch(0.3)) got.push(lt());
      if (ch(e.cb === "rb" ? 0.18 : 0.08)) { let n = ga(t); if (n) got.push("名宝【" + n + "】"); }
    }
    if (e.xr) {
      let t2 = Math.min(8, t + 1);
      got.push(gg(t2, ch(0.4) ? 3 : 2));
      add("h:" + t2, 2);
      got.push(HB[t2] + "×2");
      if (ch(0.3)) { let n = ga(t2); if (n) got.push("名宝【" + n + "】"); }
    }
    if (e.bt && G.bty) {
      G.g += G.bty.rw;
      recordEcon("in", "悬赏酬金", G.bty.rw);
      G.rp.正道 += 3;
      got.push("悬赏酬金" + fm(G.bty.rw) + "灵石");
      G.bty = null;
    }
    if (e.cb === "rb") { G.bc[G.loc] = YR(); G.bcCount = G.bcCount || {}; G.bcCount[G.loc] = (G.bcCount[G.loc] || 0) + 1; G.rp.正道 += 2; }
    if (e.cb === "sd") { got.push("宗门贡献" + scG(6)); G.rp.正道 += 8; }
    L((e.b ? "【首领】" : e.el ? "【精英】" : e.xr ? "【越阶】" : "") + "击败" + e.n + (isRepeatBoss ? "（重复讨伐，收益三成）" : "") + "，得灵石" + fm(g) + "、修为" + fm(x) + (got.length ? "；战利品：" + got.join("、") : "") + "。", "g");
    notifyResult("战斗胜利 · " + e.n, "敌人已击败，以下奖励已直接放入角色资源与背包，无需另行核对。", "good", ["灵石 +" + fm(g), "修为 +" + fm(x)].concat(got.length ? got : ["本次没有额外物品掉落"]));
    if (e.k === "n" && !e.sp && !e.cb && ch(0.25)) {
      G.nemesis = G.nemesis || [];
      cur = {
        t: `<b>【${e.n}】</b>重伤倒地，趁你收招之际捏碎遁符逃窜：“今日之仇，来日必百倍奉还！”`,
        c: [
          ["追上去斩草除根", () => {
            let exG = Math.floor(g * 0.5);
            G.g += exG;
            recordEcon("in", "追杀缴获", exG);
            G.rp.魔道 += 2;
            L(`你追上补了一剑，彻底了结了${e.n}，搜出额外灵石！`, "g");
          }],
          ["任其逃走（结下仇恨）", () => {
            G.nemesis.push({ n: e.n, lv: e.l });
            G.s.道心++;
            L(`你放走了${e.n}，双方就此结下死仇，日后历练他随时可能寻仇！道心+1。`, "mu");
          }]
        ]
      };
    }
    winY(e);
    fEnd(e, 1);
    QH("onKill", { n: e.n, l: e.l, b: e.b, el: e.el });
    if (typeof checkTitlesAndAwaken === "function") checkTitlesAndAwaken();
  }
  ui();
}

function lose() {
  let e = G.e;
  G.e = null;
  fEnd(e, 0);
  if (e.cb === "pr" || e.sp || /^spar|^tb2:/.test(e.cb || "")) {
    G.hp = Math.max(1, Math.floor(HP() * 0.2));
    L("你落败了。好在只是" + (e.cb === "pr" ? "考核" : "切磋") + "，对方点到为止。", "r");
    return ui();
  }
  if (e.cb === "tw" || (e.cb && e.cb.startsWith("tw:"))) {
    G.hp = Math.max(1, Math.floor(HP() * 0.25));
    L("你在镇妖塔中不敌退下，塔灵将你送回塔门外，性命无碍。", "r");
    return ui();
  }
  if (e.cb && e.cb.startsWith("dgn:")) {
    G.dgn = null;
    G.hp = Math.max(1, Math.floor(HP() * 0.2));
    G.m += 3;
    L("【秘境撤离】你在秘境中重伤退走，秘境之门随即闭合。", "r");
    return ui();
  }
  if (e.k !== "n") {
    notifyResult("渡劫失败", "此次冲关未成功，修为折损八成，需重新积蓄底蕴。", "bad", ["保留少量修为", "调息时间 +24个月"]);
    if (ch(0.12)) return die("天劫之下，形神俱灭。");
    G.x = Math.floor(G.x * 0.2);
    G.hp = 1;
    G.m += 24;
    L("渡劫失败，侥幸残喘，修为折损八成，需再积蓄底蕴。", "r");
  } else if (ch(e.xr ? 0.35 : 0.1)) {
    return die("败于" + e.n + "之手，身死道消。");
  } else {
    G.hp = 1;
    let lost = Math.floor(G.g / 2);
    G.g -= lost;
    recordEcon("out", "战败遗失", lost);
    G.m += 6;
    L("败于" + e.n + "，重伤逃回，灵石丢失一半。", "r");
    notifyResult("战斗失败 · " + e.n, "你重伤逃回，损失部分随身灵石；伤势恢复后可再次挑战。", "bad", ["气血降至 1", "灵石 -" + fm(lost), "休养时间 +6个月"]);
  }
  ui();
}

window.JT.Systems.Combat = { AFX, AFD, FX_NAME, fight, elAf, ac, autoFight, win, lose, winX, winY, fEnd, hasArtProc, skillCost, skillCd, skillPower };
