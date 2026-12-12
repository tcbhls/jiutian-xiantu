/* ==== js/systems/spouse.js ==== */
/* 《九天仙途》夫妻威压与独自会面系统（spouse.js）
 * 职责：
 *   1. 精确到【每一个有夫之妇】的境界与丈夫境界判断 —— 能压得住才可硬来
 *   2. 融合隐藏高手（CITY_HIDDEN）—— 城里的显示境界不可信，威压按人算
 *   3. 妻子单人遇到时的【培养感情 / 留宿 / 强行占有】三线
 *   4. 丈夫复仇入列（历练时触发）—— 性格强势 / 境界够高才回来
 *   5. 露骨演出：统一走 ERO_SCENES（按性格档 + 相位轮换），无库回退 SPOUSE_SCENES，再回退含蓄
 *
 * 注意：显示变量是 game-state.js 顶层的 let dg（不是 G.dg）。
 *      本文件所有输出一律走 show()，赋值后立刻 ui() 刷新，否则点了没反应。
 */
(function (W) {
  "use strict";

  /* ================= 工具 ================= */
  function exist() { return typeof G !== "undefined" && G; }
  function fv(id) { try { return ns(id).f; } catch (e) { return 0; } }
  function pn(id) {
    try {
      if (W.SPOUSE_WIVES && W.SPOUSE_WIVES[id] && W.SPOUSE_WIVES[id].n) return W.SPOUSE_WIVES[id].n;
    } catch (e) {}
    try { if (typeof NPC !== "undefined" && NPC && NPC[id] && NPC[id].n) return NPC[id].n; } catch (e) {}
    try { if (typeof EXTRA_FEMALES !== "undefined" && EXTRA_FEMALES && EXTRA_FEMALES[id] && EXTRA_FEMALES[id].n) return EXTRA_FEMALES[id].n; } catch (e) {}
    return "她";
  }
  function husb(id) {
    try { if (typeof COUPLES !== "undefined" && COUPLES && COUPLES[id]) return COUPLES[id]; } catch (e) {}
    try { if (W.SPOUSE_WIVES && W.SPOUSE_WIVES[id]) return W.SPOUSE_WIVES[id].husb; } catch (e) {}
    return null;
  }
  function myRealm() { return exist() ? (G.lv >> 2) : 0; }
  function herRealm(id) {
    try { if (G.npcSim && G.npcSim[id] && typeof G.npcSim[id].lv === "number") return G.npcSim[id].lv >> 2; } catch (e) {}
    try { if (W.SPOUSE_WIVES && W.SPOUSE_WIVES[id] && typeof W.SPOUSE_WIVES[id].lv === "number") return W.SPOUSE_WIVES[id].lv >> 2; } catch (e) {}
    return 0;
  }
  function realmName(lv) { try { return R[Math.min(11, lv >> 2)] + S[lv % 4]; } catch (e) { return ""; } }

  /* 统一出口：写显示变量 dg 并立刻刷新界面
   * 返回值固定为 "KEEP"，告诉 npc.js 的 dgUI 包装器"别把画面重置回 NPC 根菜单" */
  function show(node) {
    try { dg = node; } catch (e) { /* 严格模式下 dg 已在全局声明 */ }
    try { if (typeof ui === "function") ui(); } catch (e) {}
    return "KEEP";
  }

  /* 取露骨正文：ERO 优先，失败回退 spouse_scenes，再回退含蓄 */
  function scene(id, kind, cp) {
    var txt = null;
    try {
      if (W.ERO_SCENES && W.ERO_SCENES.get) txt = W.ERO_SCENES.get(id, kind, kind === "force" ? { h: cp && cp.husband } : undefined);
    } catch (e) { txt = null; }
    if (!txt) {
      try {
        if (W.SPOUSE_SCENES && W.SPOUSE_SCENES.has && W.SPOUSE_SCENES.has(id)) txt = W.SPOUSE_SCENES.get(id, kind === "force" ? "force" : "scenes");
      } catch (e) { txt = null; }
    }
    return txt;
  }

  /* 城中隐藏高手：取最高实际境界（用于"以境界压人"的兜底上限） */
  function cityHiddenTop(loc) {
    try {
      if (W.CITY_HIDDEN && W.CITY_HIDDEN[loc] && W.CITY_HIDDEN[loc].length) {
        return W.CITY_HIDDEN[loc].reduce(function (m, h) { return Math.max(m, h.lv); }, 0);
      }
    } catch (e) {}
    return 0;
  }

  /* 单人判断：这位妻是否处于"可独会"状态（丈夫已故或外出不在家） */
  function isAlone(id) {
    var cp = husb(id);
    if (!cp) return false;
    try {
      var s = ns(id);
      if (s && s.husbDead) return true;
    } catch (e) {}
    if (W.JT_FEM_MIND && typeof W.JT_FEM_MIND.isHusbandPresent === "function") {
      return !W.JT_FEM_MIND.isHusbandPresent(id);
    }
    G.sf = G.sf || {};
    var flag = G.sf["alone_" + id];
    if (flag == null) {
      flag = typeof cp.away !== "undefined" ? cp.away : 1;
      G.sf["alone_" + id] = flag;
    }
    return flag > 0;
  }

  /* 回合力度的判断：完全压制 / 勉强压制 */
  function supLevel(id, cp) {
    var myR = myRealm(), hR = cp && cp.hLv ? (cp.hLv >> 2) : 0;
    if (myR > Math.max(herRealm(id), hR)) return 2;            // 稳稳压过夫妻双方
    if (myR >= herRealm(id) && myR >= hR - 3) return 1;        // 压得住她，丈夫未必真敢动手
    return 0;
  }

  /* ================= 核心：上门/遇见 ================= */
  function approach(id) {
    if (!exist()) return;
    var cp = husb(id);
    if (!cp) return;
    G.sf = G.sf || {};
    var nameN = pn(id);
    var c = [];

    /* —— 基础：叙话 / 打听 —— */
    c.push(["与她说说闲话", function () {
      var add;
      try {
        var ok = (typeof mOnce === "function") ? mOnce(ns(id), "mChat") : true;
        add = ok ? af(id, 2 + Math.floor(Math.random() * 3)) : "（本月已叙过，好感不再累加）";
      } catch (e) { add = ""; }
      var ovLine = W.JT_FEM_MIND && W.JT_FEM_MIND.getChatOverride(id);
      var line = ovLine || ("“" + ((W.SPOUSE_WIVES && W.SPOUSE_WIVES[id] && W.SPOUSE_WIVES[id].ch) ? W.SPOUSE_WIVES[id].ch()[0] : "她朝你点一点头。") + "”");
      return show(nd(line + "<br><small class='g'>" + add + "</small>", id));
    }]);
    c.push(["打听这城里的底细", function () {
      var rawTip = (W.SPOUSE_WIVES && W.SPOUSE_WIVES[id] && W.SPOUSE_WIVES[id].tip)
        ? W.SPOUSE_WIVES[id].tip() : "";
      var tip = (W.JT_FEM_MIND && W.JT_FEM_MIND.getSpouseCityTip)
        ? W.JT_FEM_MIND.getSpouseCityTip(id, rawTip)
        : (rawTip || "她笑着岔开了话。");
      return show(nd((tip.startsWith("“") || tip.startsWith(nameN)) ? tip : ("“" + tip + "”"), id));
    }]);

    /* —— 独自在家时：可独会 —— */
    if (isAlone(id)) {
      c.push([
        "（她独自在家）拜访求见",
        function () {
          var soloScenes = G.spSoloSeen = G.spSoloSeen || {};
          var key = id + "_" + Math.floor(G.m / 12);
          var opts = [];

          /* A. 培养感情 */
          opts.push(["【培养感情】陪她说说话，送她点小惊喜", function () {
            return show(dateOrder(id, "grow", cp));
          }]);

          /* B. 留宿（好感够高才出现，优先走多情景性格＋因果适配库） */
          if (fv(id) >= 100) {
            opts.push([ns(id).husbDead ? "【留宿】夜深宅静，留在她房中过夜" : "【留宿】她默许你留下过夜", function () {
              var t = W.JT_FEM_MIND ? W.JT_FEM_MIND.getIntimateScene(id, "bed", !ns(id).husbDead && fv("h_" + id) >= 30) : null;
              if (!t) t = scene(id, "bed", cp);
              if (!t) t = nameN + "替你留了半盏灯，门也没闩。";
              try { af(id, 8); } catch (e) {}
              if (exist() && typeof HP === "function") G.hp = HP();
              if (exist() && typeof MP === "function") G.mp = MP();
              return show(nd(t + "<br><br><small class='g'>好感 +8 · 气血灵力全满</small>", id));
            }]);
          }

          /* C. 强行占有（彻底修正：丈夫已死绝不再写“丈夫的气息仍在附近”！） */
          var sp = supLevel(id, cp);
          var isHusbDeadHere = !!(ns(id) && ns(id).husbDead);
          if (isHusbDeadHere || sp > 0) {
            var forceLbl = isHusbDeadHere
              ? "【威压】趁她孤苦无依，强行压迫占有"
              : (sp === 2 ? "【威压】以绝强境界强行占有她" : "【威压】强行占有她（暗防其夫折返）");
            opts.push([forceLbl, function () {
              return show(forceAction(id, cp));
            }]);
          } else {
            opts.push(["……（境界不足，须知难而退）", function () {
              return show(nd("你试探着以气势压她，却在她屋檐下的暗处察觉到一股远胜于你的气息隐隐锁定了你。果然——<b>"
                + cp.husband + "</b>（" + realmName(cp.hLv) + "）并未真正离开。你只能悻悻收手。", id));
            }]);
          }

          /* D. 离开 */
          opts.push(["告辞", function () {
            var bye = (W.JT_FEM_MIND && W.JT_FEM_MIND.getSoloFarewell)
              ? W.JT_FEM_MIND.getSoloFarewell(id)
              : (nameN + "送你到门口，轻轻掩上了门。");
            return show(nd(bye, id));
          }]);

          /* 每年只能单独照面一次的提示，改为全性格＋因果状态响应式开场白 */
          var firstThisYear = !soloScenes[key];
          soloScenes[key] = 1;
          var head = (W.JT_FEM_MIND && W.JT_FEM_MIND.getSoloVisitHead)
            ? W.JT_FEM_MIND.getSoloVisitHead(id, firstThisYear)
            : (firstThisYear
              ? nameN + "独处时面见你，鬓发有些乱，像是刚从里屋出来。她侧身让你进门，把门闩轻轻落下。"
              : nameN + "又把门开了一线：“这个月已经见过了。”她声音很低，还是让开了路。");
          return show(nd(head, id, opts));
        }
      ]);
    } else {
      var hp = W.JT_FEM_MIND ? W.JT_FEM_MIND.getHusbProfile(cp) : { act: "冷眼坐在堂中", talk: function () { return "“道友请自重。”"; }, anger: "暴怒出手！" };
      var hId = "h_" + id;
      var hFav = 0, hRel = "普通";
      try { hFav = ns(hId).f || 0; hRel = typeof getPlayerRel === "function" ? getPlayerRel(hId) : "普通"; } catch (e) {}
      var isHusbFriend = hFav >= 30 || hRel === "挚友";

      if (isHusbFriend) {
        c.push(["与挚友" + cp.husband + "把酒叙话", function () {
          try { af(hId, 3); } catch (e) {}
          return show(nd(cp.husband + "哈哈大笑着替你满上一碗灵酒：“老弟来得正好！家里刚备了热菜，别客气！”<br><small class='g'>与" + cp.husband + "交情更深（好感+3）</small>", id));
        }]);
        c.push(["趁" + cp.husband + "转身添酒时，悄悄向她递去眼神", function () {
          try { af(id, 4); } catch (e) {}
          return show(nd("趁着" + cp.husband + "背过身去取酒坛的工夫，你指尖在桌底轻轻碰了碰" + nameN + "的手背。她浑身微微一颤，飞快朝丈夫背影瞥了一眼，耳根瞬间红透，却悄悄回勾住你的手指半瞬才松开。<br><small class='y'>【朋友妻之刺激】" + cp.husband + "端着酒转回身时，还笑着招呼你多喝两杯。（" + nameN + "好感+4）</small>", id));
        }]);
      } else {
        c.push(["顺势周旋交谈（依对方性格试探缓和气氛）", function () {
          var tr = cp.hTrait || "刚烈";
          var smart = (G.s && (G.s.悟性 + G.s.魅力)) || 12;
          if (tr === "憨直" || tr === "沉默") {
            try { af(hId, 4); } catch (e) {}
            return show(nd((tr === "憨直"
              ? cp.husband + "挠了挠头笑道：“道友说话倒爽快！来来，坐下喝口粗茶。”"
              : cp.husband + "沉默片刻，目光稍缓，朝你微微颔首示意可以坐下。")
              + "<br><small class='g'>对方戒心缓和（" + cp.husband + "好感+4）</small>", id));
          }
          if (tr === "城府" || tr === "多疑" || tr === "伪善") {
            if (smart >= 18) {
              try { af(hId, 3); } catch (e) {}
              return show(nd("面对" + cp.husband + "笑里藏刀的试探，你滴水不漏地以讨教修行与坊市行情作答。对方端着茶盏沉吟片刻，笑道：“倒是本座多虑了，道友请茶。”<br><small class='g'>周旋得体，打消疑心（" + cp.husband + "好感+3）</small>", id));
            }
            return show(nd(cp.husband + "笑眯眯地打量着你：“道友这番话……听着可不太像顺路啊。”虽未立刻赶人，眼神却越发玩味。", id));
          }
          if (smart >= 16) {
            try { af(hId, 2); } catch (e) {}
            return show(nd("你顺着" + cp.husband + "的脾气夸了两句他的本行手艺，对方紧绷的脸色顿时缓和不少：“算你小子有几分眼力！”<br><small class='g'>" + cp.husband + "态度软化（好感+2）</small>", id));
          }
          return show(nd(cp.husband + hp.act + "，冷声道：" + hp.talk(String(cp.husband).replace(/^.*·/, ""), nameN), id));
        }]);
      }
      c.push(["与" + cp.husband + "正面交锋 / 挑衅", function () {
        return show(nd("<b>" + cp.husband + "</b>（" + realmName(cp.hLv) + " · 性格：" + (cp.hTrait || "刚烈") + "）：<br>" + hp.talk(String(cp.husband).replace(/^.*·/, ""), nameN) + "<br><small class='mu'>" + (cp.hPer || "") + "</small>", id, [
          ["拱手客套两句", function () { return show(nd("你言辞滴水不漏，对方冷哼一声不再多言。", id)); }],
          ["故意言语挑衅（激怒丈夫）", function () {
            dg = null;
            if (typeof L === "function") L("你当面出言挑衅" + cp.husband + "！对方瞬间暴怒！", "r");
            if (typeof fight === "function") fight(cp.husband + "（护妻暴怒）", cp.hLv, "n", 1.15, 1, 0, "killhusb:" + id + ":open");
            return 0;
          }],
          ["返回", function () { return 0; }]
        ]));
      }]);
      c.push(["【强夺】不顾其夫在侧，当面强迫她！（丈夫必暴怒死斗）", function () {
        if (myRealm() >= (cp.hLv >> 2) + 2) {
          var fRes = W.JT_FEM_MIND ? W.JT_FEM_MIND.recordForceOutcome(id, true) : { summary: "" };
          G.husbandNemesis = G.husbandNemesis || [];
          if (!G.husbandNemesis.some(function (h) { return h.wifeId === id; })) {
            G.husbandNemesis.push({ wifeId: id, wifeName: nameN, hName: cp.husband, lv: cp.hLv, hTrait: cp.hTrait || "刚烈", atM: G.m });
          }
          if (typeof L === "function") L("你释放碾压境界的威压震慑住" + cp.husband + "，当面强占了" + nameN + "！", "r");
          return show(nd("你神识如山岳般镇压而下，<b>" + cp.husband + "</b>被压得单膝跪地、吐血嘶吼却动弹不得，只能眼睁睁看着你走近" + nameN + "……<br><br><small class='r'>" + fRes.summary + "<br>【血海深仇】" + cp.husband + "已立下毒誓，日后必拼死寻你复仇！</small>", id));
        }
        dg = null;
        if (typeof L === "function") L("你当着" + cp.husband + "的面欲强行出手，" + cp.husband + "目眦欲裂，拔刃与你死斗！", "r");
        if (typeof fight === "function") fight(cp.husband + "（护妻暴怒）", cp.hLv, "n", 1.2, 1, 0, "killhusb:" + id + ":front_force");
        return 0;
      }]);
    }

    var sNow = ns(id);
    if (sNow && sNow.husbDead && !sNow.husbKillKnown && !sNow.consoled) {
      c.push(["【安慰】她新近丧夫，趁虚轻声抚慰", function () {
        sNow.consoled = 1;
        var aStr = af(id, 20);
        return show(nd(nameN + "一身素衣眼眶通红，见你温言相慰，再也忍不住伏在你肩头抽泣起来：“往后……只剩我一人了……”<br><small class='g'>她对你生出强烈依赖！" + aStr + "</small>", id));
      }]);
    }

    c.push(["告辞", function () { return 0; }]);
    var husbBanner = (sNow && sNow.husbDead)
      ? "<br>亡夫：<b>" + cp.husband + "（已故）</b> · <b class='g'>此刻独自在家</b>"
      : "<br>丈夫：<b>" + cp.husband + "</b>（" + realmName(cp.hLv) + " · 性格：" + (cp.hTrait || "刚烈") + "）"
        + (cp.bond ? " · 夫妻：" + cp.bond : "")
        + (isAlone(id) ? " · <b class='g'>此刻独自在家</b>" : " · <b class='r'>丈夫此刻就在身边（不可偷偷双修）</b><br><small class='mu'><i>" + (cp.hPer || "") + "</i></small>");
    return show(nd("<b>" + nameN + "</b><br><small>"
      + ((W.SPOUSE_WIVES && W.SPOUSE_WIVES[id] && W.SPOUSE_WIVES[id].look) || "")
      + husbBanner + "</small>", id, c));
    try { if (typeof L === "function") L("你拜访了" + nameN + "。", "mu"); } catch (e) {}
    return "KEEP";
  }

  /* —— 培养感情路线（全角色性格＋因果状态响应式） —— */
  function dateOrder(id, kind, cp) {
    var nameN = pn(id);
    try { af(id, 6); } catch (e) {}
    var f = fv(id), t;

    if (kind === "grow") {
      if (W.JT_FEM_MIND && W.JT_FEM_MIND.getGrowDateText) {
        t = W.JT_FEM_MIND.getGrowDateText(id, f);
      } else {
        t = nameN + "靠在你身侧轻声叙话，气氛渐暖。";
      }
      t += "<br><small class='g'>好感 +6</small>";
    } else {
      t = nameN + "在院里与你说了好一阵话。";
    }
    return nd(t, id);
  }

  /* —— 强行占有 —— */
  function forceAction(id, cp) {
    var nameN = pn(id);
    var sp = supLevel(id, cp);
    var sNow = null;
    try { sNow = ns(id); } catch (e) {}
    var husbDead = !!(sNow && sNow.husbDead);
    var preFav = fv(id);

    /* 前置：仅丈夫尚在人世时，记录仇恨（丈夫复仇） */
    G.husbandNemesis = G.husbandNemesis || [];
    var already = G.husbandNemesis.some(function (h) { return h.wifeId === id; });
    var husbandTraits = ["暴烈", "占有", "记仇", "蛮横", "兽性", "伪善", "阴冷", "狂暴",
      "刚烈", "护短", "权势", "阴毒", "多疑", "城府"];
    var strong = !husbDead && !!(cp.hTrait && husbandTraits.indexOf(cp.hTrait) >= 0);

    if (!already && strong) {
      G.husbandNemesis.push({
        wifeId: id,
        wifeName: nameN,
        hName: cp.husband,
        lv: cp.hLv,
        hTrait: cp.hTrait || "暴烈",
        atM: G.m
      });
    }

    /* 演出与复杂心理结算（按性格＋丈夫生死＋强迫前好感定制成人向文本） */
    var txt = (W.JT_FEM_MIND && W.JT_FEM_MIND.getForceScene)
      ? W.JT_FEM_MIND.getForceScene(id, cp, sp, preFav)
      : (scene(id, "force", cp) || ("你以绝对境界压住" + nameN + "，房内的动静低了下去，只余断续的呜咽。"));
    var fRes = W.JT_FEM_MIND ? W.JT_FEM_MIND.recordForceOutcome(id, false) : { summary: "" };
    if (fRes && fRes.summary) {
      txt += "<br><br><small class='r'>" + fRes.summary + "</small>";
    }

    /* 奖励：气血灵力回补 + 少量修为 */
    try { if (typeof gx === "function") gx(Math.floor((typeof NEED === "function" ? NEED() : 100)) * 0.05); } catch (e) {}
    try { if (exist() && typeof HP === "function") G.hp = Math.min(HP(), (G.hp || 0) + Math.floor((HP() || 1) * 0.2)); } catch (e) {}
    try { if (exist() && typeof MP === "function") G.mp = Math.min(MP(), (G.mp || 0) + Math.floor((MP() || 1) * 0.2)); } catch (e) {}
    try { if (G && G.rp && typeof G.rp.魔道 === "number") G.rp.魔道 += 2; } catch (e) {}

    var tail = "";
    if (strong) {
      tail += "<br><small class='r'>【血海深仇】" + cp.husband + "（" + cp.hTrait + "）已记下此仇，日后历练中必来寻你！</small>";
    }
    return nd(txt + tail, id);
  }

  /* ================= 隐藏高手探测 ================= */
  function probeCityMaster(loc) {
    if (!loc) loc = G && G.loc;
    var top = cityHiddenTop(loc);
    if (!top) return null;
    return {
      top: top,
      topRealm: realmName(top),
      hidden: (W.CITY_HIDDEN && W.CITY_HIDDEN[loc]) || [],
      canOverawe: myRealm() > (top >> 2)
    };
  }

  W.SpouseModule = {
    approach: approach,
    isAlone: isAlone,
    rollSolo: function (id) { return isAlone(id); },
    markSolo: function () {},
    cityHiddenTop: cityHiddenTop,
    probeCityMaster: probeCityMaster,
    forceAction: forceAction,
    supLevel: supLevel,
    scene: scene
  };
  if (W.JT && W.JT.Systems) W.JT.Systems.Spouse = W.SpouseModule;
})(window);
