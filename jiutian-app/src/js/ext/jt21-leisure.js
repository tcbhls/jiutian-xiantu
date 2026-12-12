/* ==== 九天仙途 2.1 红尘卷 扩展包：闲情雅趣 · 红尘回忆 · 情趣尺度 · 连续历练 · 战斗动效 · 成年确认 ====
 * 挂载方式：包装 NPC[id].op() / window.ui，新增 window.JT21；不改战斗数值、掉落与旧存档结构。
 * 新增存档字段：G.lz（闲情冷却）、G.memo（回忆解锁），缺省即为空，旧档可直接读取。
 * 内容口径：全部为成年角色、两情相悦的含蓄亲密描写；强制 / 胁迫类分支在本版统一关闭。
 * 回滚：删掉本 <script> 块即可。
 */
(function (W) {
  "use strict";
  if (typeof NPC !== "object" || typeof nd !== "function") return;

  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (_) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (_) {} }
  };

  /* ================= 一、情趣尺度（1 清水 / 2 微醺 / 3 浓情） ================= */
  var ERO_LB = { 1: "清水·点到为止", 2: "微醺·半遮半掩", 3: "浓情·不加删节" };
  function eroLv() { var v = +LS.get("xxEro", "3"); return v >= 1 && v <= 3 ? v : 3; }
  function applyEro() { W.ERO_LEVEL = eroLv(); }
  applyEro();

  var FADE = ["（烛影摇红，余下的便不足为外人道了。）", "（帐幔垂落，一夜缱绻，按下不表。）", "（灯花轻爆，窗纸上只余两道交叠的影子。）"];
  /* 对其它来源的长段亲密正文做“淡出”处理：清水保留约四成，微醺保留约七成，浓情原样 */
  function soften(txt) {
    var lv = eroLv();
    if (lv >= 3 || typeof txt !== "string" || txt.length < 160) return txt;
    var sep = /(?:<br\s*\/?>\s*){2,}|\n+/;
    var parts = txt.split(sep).filter(function (x) { return x && x.trim(); });
    if (parts.length < 3) return txt;
    var keep = Math.max(1, Math.ceil(parts.length * (lv === 1 ? 0.4 : 0.7)));
    if (keep >= parts.length) return txt;
    return parts.slice(0, keep).join("<br><br>") + "<br><br><small class=\"mu\">" + FADE[Math.floor(Math.random() * FADE.length)] + "</small>";
  }
  function wrapGetter(obj, key, softenKinds) {
    if (!obj || typeof obj[key] !== "function") return;
    var orig = obj[key];
    obj[key] = function (id, kind) {
      if (kind === "force") return null;                         /* 强制类演出本版关闭 */
      var r = orig.apply(this, arguments);
      return softenKinds ? soften(r) : r;
    };
  }
  wrapGetter(W.ERO_SCENES, "get", false);                        /* 自带 ERO_LEVEL 分段 */
  wrapGetter(W.SPOUSE_SCENES, "get", true);
  if (W.JT_FEM_MIND) {
    wrapGetter(W.JT_FEM_MIND, "getIntimateScene", true);
    if (typeof W.JT_FEM_MIND.getForceScene === "function") W.JT_FEM_MIND.getForceScene = function () { return ""; };
  }

  /* ================= 二、闲情雅趣：五种两情相悦的小聚 ================= */
  /* 性格档：ql 清冷 / ja 娇蛮 / wn 温软 / yy 妖艳 / ss 飒爽 / qx 羞怯 / sg 世故；{p}=她的名字 */
  var ACTS = [
    { k: "wine", n: "月下对酌", ico: "🍶", need: 30, fav: 5, d: "温一壶酒，借月色说些平日不说的话。",
      rw: "灵力回满", fx: function () { G.mp = MP(); } },
    { k: "hair", n: "为她绾发", ico: "🪮", need: 50, fav: 6, d: "执梳替她理一回青丝，指尖总会不经意擦过后颈。",
      rw: "两成半几率道心+1", fx: function () { if (ch(0.25)) { G.s.道心 += 1; return "道心+1"; } } },
    { k: "rub", n: "推拿渡气", ico: "💆", need: 70, fav: 7, d: "以灵力替她推开肩背的僵劲，掌心贴着脊线一寸寸走。",
      rw: "气血回满 · 修为+3%", fx: function () { G.hp = HP(); gx(Math.floor(NEED() * 0.03)); } },
    { k: "bath", n: "灵泉共浴", ico: "♨️", need: 100, fav: 8, d: "雾气氤氲的灵泉，肩并着肩，水面下十指相扣。",
      rw: "气血灵力全满 · 修为+5%", fx: function () { G.hp = HP(); G.mp = MP(); gx(Math.floor(NEED() * 0.05)); } },
    { k: "night", n: "同榻夜话", ico: "🌙", need: 130, fav: 10, d: "灯残夜深，相拥而眠，把最软的话留到帐子落下之后。",
      rw: "修为+6% · 一成半几率根骨/悟性+1", fx: function () { gx(Math.floor(NEED() * 0.06)); if (ch(0.15)) { var k = ch(0.5) ? "根骨" : "悟性"; G.s[k] += 1; return k + "+1"; } } }
  ];

  /* 文本数据见 js/data/leisure_text.js */
  var TXT = (W.JT21_TEXT || {}).common || {};
  var TXT_ID = (W.JT21_TEXT || {}).byId || {};

  var TAG_ARCH = { 清冷: "ql", 孤高: "ql", 端静: "ql", 嘴硬: "ja", 娇蛮: "ja", 活泼: "ja", 温柔: "wn", 温婉: "wn", 妖艳: "yy", 妩媚: "yy", 泼辣: "sg", 精明: "sg", 豪爽: "ss", 好胜: "ss", 羞怯: "qx" };
  function archOf(id) {
    var a = null;
    try { if (W.ERO_SCENES && ERO_SCENES._ARCH) a = ERO_SCENES._ARCH[id]; } catch (_) {}
    if (!a && NPC[id] && NPC[id].tag) a = TAG_ARCH[NPC[id].tag];
    if (!a) { try { var ef = typeof EXTRA_FEMALES !== "undefined" && EXTRA_FEMALES[id]; if (ef && ef.stance) a = TAG_ARCH[ef.stance]; } catch (_) {} }
    return TXT.wine[a] ? a : "wn";
  }
  function isFem(id) {
    try {
      if (typeof FEM_LOOKS !== "undefined" && FEM_LOOKS[id]) return true;
      if (typeof EXTRA_FEMALES !== "undefined" && EXTRA_FEMALES[id]) return true;
      if (W.SPOUSE_WIVES && W.SPOUSE_WIVES[id]) return true;
    } catch (_) {}
    return false;
  }
  function femIds() { return Object.keys(NPC).filter(function (id) { return isFem(id) && !NPC[id].isHusband; }); }
  function nameOf(id) { return (NPC[id] && NPC[id].n) || "她"; }
  function LZ() { G.lz = G.lz && typeof G.lz === "object" ? G.lz : {}; return G.lz; }
  function MEMO() { G.memo = G.memo && typeof G.memo === "object" ? G.memo : {}; return G.memo; }
  function usedThisMonth(id) { return LZ()[id] === G.m; }
  function blocked(id) {
    try {
      if (NDEAD(id)) return "故人已逝";
      var s = ns(id);
      if (s.hate) return "她对你心存芥蒂，先设法赔礼化解";
      if (typeof getPlayerRel === "function" && getPlayerRel(id) === "死敌") return "你们已是死敌";
    } catch (_) {}
    return "";
  }
  function husbNear(id) {
    try { return typeof COUPLES !== "undefined" && COUPLES[id] && !ns(id).husbDead; } catch (_) { return false; }
  }
  function sceneHtml(id, k, replay) {
    var t = (TXT_ID[id] && TXT_ID[id][k]) || (TXT[k] || {})[archOf(id)] || TXT.wine.wn;
    var nm_ = nameOf(id);
    var pre = !replay && husbNear(id) ? "<span class=\"lz-pre\">她先四下望了一眼，确认无人留意，才放心随你而去。</span>" : "";
    var body = t[0].replace(/\{p\}/g, nm_);
    var tail = eroLv() >= 2 ? "<span class=\"lz-tail\">" + t[1].replace(/\{p\}/g, nm_) + "</span>" : "<span class=\"lz-tail\">（余下的温存，尽在不言中。）</span>";
    var coda = "";
    try {
      var cx = eroLv() >= 3 && W.JT_XTEXT && JT_XTEXT.coda && JT_XTEXT.coda[k];
      if (cx && cx[archOf(id)]) coda = "<span class=\"lz-tail\" style=\"color:var(--fg)\">" + cx[archOf(id)].replace(/{p}/g, nm_) + "</span>";
    } catch (_) {}
    return "<div class=\"lz-scene\">" + pre + body + tail + coda + "</div>";
  }

  function doAct(id, a) {
    var why = blocked(id);
    if (why) return nd(why + "。", id);
    if (usedThisMonth(id)) return nd(nameOf(id) + "笑着推了推你：“这个月已经陪过你了，贪心。”<br><small class=\"mu\">（每位红颜每月可小聚一次，下月再来）</small>", id);
    if (fv(id) < a.need) return nd("你们的情分还不到这一步。<br><small class=\"mu\">（需好感 " + a.need + "，当前 " + fv(id) + "）</small>", id);
    LZ()[id] = G.m;
    var m = MEMO(); m[id] = m[id] || {}; var first = !m[id][a.k]; m[id][a.k] = (m[id][a.k] || 0) + 1;
    var extra = "";
    try { extra = a.fx() || ""; } catch (_) {}
    var favStr = "";
    try { favStr = af(id, a.fav) || ""; } catch (_) {}
    L("【闲情·" + a.n + "】你与" + nameOf(id) + "小聚片刻，情意渐浓。" + favStr, "g");
    if (first) { try { addBio("红尘闲情", "初次与" + nameOf(id) + a.n + "。"); } catch (_) {} }
    return nd("<div class=\"ev-hd\">" + a.ico + " " + a.n + "</div>" + sceneHtml(id, a.k) +
      "<span class=\"lz-rw\">" + a.rw.split(" · ")[0] + (extra ? " · " + extra : "") + " " + favStr + (first ? " · 已收入「红尘回忆」" : "") + "</span>", id,
      [["返回" + nameOf(id), function () { return nRoot(id); }], ["告辞", function () { return 0; }]]);
  }

  function leisureNode(id) {
    var f = fv(id), used = usedThisMonth(id), why = blocked(id);
    var node = nd("<b>🍶 闲情雅趣 · " + nameOf(id) + "</b><br><small class=\"mu\">" +
      (why ? why + "。" : used ? "本月已与她小聚过，下月再来。" : "每位红颜每月可小聚一次，不耗时日；情分越深，可做的事越亲近。") +
      "（当前好感 " + f + "）</small>", id,
      [["返回" + nameOf(id), function () { return nRoot(id); }], ["告辞", function () { return 0; }]]);
    node.cards = ACTS.map(function (a) {
      var lock = f < a.need;
      return {
        title: a.ico + " " + a.n, badge: lock ? "需好感" + a.need : (MEMO()[id] && MEMO()[id][a.k] ? "已历" + MEMO()[id][a.k] + "次" : "新"),
        desc: lock ? "情分未到，再多相处些时日。" : a.d + "　<span class=\"g\">" + a.rw + " · 好感+" + a.fav + "</span>",
        dis: lock || used || !!why,
        fn: function () { return doAct(id, a); }
      };
    });
    return node;
  }

  /* 把入口挂进每位女修的对话选项（原选项之后追加） */
  function hookOps() { femIds().forEach(function (id) {
    var N = NPC[id];
    if (!N || typeof N.op !== "function" || N._lzHook) return;
    N._lzHook = 1;
    var orig = N.op;
    N.op = function () {
      var out = orig.apply(this, arguments) || [];
      try {
        if (G && fv(id) >= ACTS[0].need && !blocked(id)) {
          out.push(["【闲情】邀她小聚" + (usedThisMonth(id) ? "（本月已聚）" : ""), function () { return leisureNode(id); }]);
        }
      } catch (_) {}
      return out;
    };
  }); }
  hookOps();
  W.addEventListener("load", hookOps);

  function eligible() {
    return femIds().filter(function (id) { try { return fv(id) >= ACTS[0].need && !NDEAD(id); } catch (_) { return false; } })
      .sort(function (a, b) { return fv(b) - fv(a); });
  }
  function sealOf(id) { return nameOf(id).replace(/^.*·/, "").slice(0, 1); }

  function openLeisureHub() {
    var list = eligible();
    var node = nd("<b>🍶 闲情雅趣</b><br><small class=\"mu\">与好感 30 以上的红颜小聚：对酌、绾发、推拿、共浴、夜话。每人每月一次，需与她同处一城。</small>" +
      (list.length ? "" : "<br><br><small>尚无可相邀的红颜。先去「城中人物」多走动——叙话、赠礼、替她办事，好感到 30 便可相邀。</small>"),
      null, [["返回", function () { return 0; }]]);
    node.cards = list.map(function (id) {
      return {
        rawHtml: function (runOpt) {
          var here = npcLoc(id) === G.loc, used = usedThisMonth(id), why = blocked(id);
          var can = here && !used && !why;
          var open = ACTS.filter(function (a) { return fv(id) >= a.need; }).length;
          var dots = ACTS.map(function (a, i) { return i < open ? "●" : "○"; }).join("");
          var st = why ? why : !here ? "在" + npcLoc(id) : used ? "本月已聚" : "可相邀 ›";
          return "<div class=\"row\" style=\"display:block;padding:9px 11px;margin-bottom:6px" + (can ? "" : ";opacity:.6;cursor:default") + "\" " +
            (can ? "data-i=\"" + act(runOpt(function () { return leisureNode(id); })) + "\"" : "") + ">" +
            "<div class=\"lz-row\"><div class=\"npc-seal fem\">" + sealOf(id) + "</div><div class=\"lz-info\"><b>" + nameOf(id) + "</b> <span class=\"lz-dots\">" + dots + "</span>" +
            "<small>好感 " + fv(id) + " · " + (NPC[id].tt || "") + "</small></div><i class=\"" + (can ? "ac" : "mu") + "\" style=\"font-style:normal;font-size:12.5px\">" + st + "</i></div></div>";
        }
      };
    });
    dg = node; ui();
  }
  function leisureSummary() {
    try { var l = eligible(); return l.length ? l.filter(function (id) { return !usedThisMonth(id); }).length + "/" + l.length + " 人可邀" : "好感30开启"; } catch (_) { return "红尘小聚"; }
  }

  /* ================= 三、红尘回忆：已解锁场景随时重温 ================= */
  function memoCount() { var m = MEMO(), n = 0; Object.keys(m).forEach(function (id) { n += Object.keys(m[id] || {}).length; }); return n; }
  function memoSummary() { try { var n = memoCount(); (W.JT21.memoCounters || []).forEach(function (fn) { n += fn() || 0; }); return n ? "已收录 " + n + " 段" : "尚无回忆"; } catch (_) { return "尚无回忆"; } }
  function openMemo() {
    var m = MEMO(), ids = Object.keys(m).filter(function (id) { return NPC[id] && Object.keys(m[id] || {}).length; });
    var total = femIds().length * ACTS.length;
    var node = nd("<b>💌 红尘回忆</b><br><small class=\"mu\">与红颜共度过的闲情片段都收在这里，可随时重温（不计次数、无奖励）。收录进度 " + memoCount() + "/" + total + "。</small>" +
      (ids.length ? "" : "<br><br><small>还没有回忆。去「闲情雅趣」邀她小聚，第一段回忆便会落在这里。</small>"),
      null, [["返回", function () { return 0; }]]);
    var cards = [];
    ids.forEach(function (id) {
      ACTS.forEach(function (a) {
        if (!m[id][a.k]) return;
        cards.push({
          title: a.ico + " " + nameOf(id) + " · " + a.n, badge: "×" + m[id][a.k], desc: a.d,
          fn: function () {
            var n2 = nd("<div class=\"ev-hd\">" + a.ico + " " + a.n + " · 重温</div>" + sceneHtml(id, a.k, true), null,
              [["回到回忆录", function () { openMemo(); return "KEEP"; }], ["合上", function () { return 0; }]]);
            return n2;
          }
        });
      });
    });
    /* 其它模块（如合欢秘卷）通过 JT21.memoProviders 追加自己的回忆卡片 */
    (W.JT21.memoProviders || []).forEach(function (fn) { try { cards = cards.concat(fn() || []); } catch (_) {} });
    node.cards = cards;
    dg = node; ui();
  }

  /* ================= 四、连续历练 ================= */
  var ADV_OPTS = [1, 3, 5, 10];
  function autoAdvN() { var v = +LS.get("xxAutoAdv", "1"); return ADV_OPTS.indexOf(v) >= 0 ? v : 1; }
  function autoAdvLabel() { var n = autoAdvN(); return n > 1 ? "每次 ×" + n : "关（单次）"; }
  function cycleAutoAdv() { var i = ADV_OPTS.indexOf(autoAdvN()); LS.set("xxAutoAdv", String(ADV_OPTS[(i + 1) % ADV_OPTS.length])); return autoAdvLabel(); }
  function autoAdvRun() {
    var n = autoAdvN(), done = 0, wins = 0, why = "";
    var g0 = G.g, k0 = G.k || 0;
    for (var i = 0; i < n; i++) {
      if (!G) return;
      if (G.e || cur || dg || shop || idt) { why = "遇到需要你亲自定夺的事"; break; }
      if (G.hp < HP() * 0.45) { why = "气血不足四成半，先行疗伤"; break; }
      adv(); done++;
      if (!G) return;
      if (G.e) {
        if (G.e.bm || G.e.k !== "n" || G.e.el) { why = "遭遇强敌，交由你亲自应对"; break; }
        autoFight();
        if (!G) return;
        if (G.e) { why = "战况胶着，交由你亲自应对"; break; }
        wins++;
      }
      if (cur || dg) { why = "途中遇到奇遇"; break; }
    }
    if (!G) return;
    if (done > 1 || why) {
      L("【连续历练】历练 " + done + " 次，胜 " + wins + " 场，斩敌 " + ((G.k || 0) - k0) + "，灵石 " + (G.g - g0 >= 0 ? "+" : "") + fm(G.g - g0) + (why ? "；" + why + "而停下。" : "。"), why ? "mu" : "g");
    }
    ui();
  }

  /* ================= 五、战斗动效：飘字、受击抖动、血条过渡 ================= */
  var prevB = null;
  function floater(host, txt, cls) {
    if (!host) return;
    var el = document.createElement("span");
    el.className = "fx-float " + cls;
    el.textContent = txt;
    el.style.left = (38 + Math.random() * 24) + "%";
    host.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1000);
  }
  function animBar(host, fromPct) {
    var i = host && host.querySelector(".bar i");
    if (!i || fromPct == null) return;
    var to = i.style.width;
    i.style.transition = "none"; i.style.width = fromPct + "%";
    void i.offsetWidth;
    i.style.transition = ""; i.style.width = to;
  }
  function pct(v, m) { return Math.max(0, Math.min(100, v / Math.max(1, m) * 100)); }
  var origUi = W.ui;
  if (typeof origUi === "function") {
    W.ui = function () {
      /* 行动函数先改数值再调 ui()，所以要与“上一帧渲染时”的数值比较 */
      var before = prevB;
      var r = origUi.apply(this, arguments);
      try { prevB = (G && G.e) ? { ref: G.e, ehp: G.e.hp, emh: G.e.mh, php: G.hp, pmh: HP() } : null; } catch (_) { prevB = null; }
      try {
        if (G && G.e && before && before.ref === G.e) {
          var pe = document.getElementById("bf-e"), pp = document.getElementById("bf-p");
          var dE = Math.round(before.ehp - G.e.hp), dP = Math.round(before.php - G.hp);
          animBar(pe, pct(before.ehp, before.emh)); animBar(pp, pct(before.php, before.pmh));
          if (dE > 0) { floater(pe, "-" + fm(dE), "dmg" + (dE >= G.e.mh * 0.3 ? " big" : "")); pe.classList.add("fx-shake"); }
          else if (dE < 0) floater(pe, "+" + fm(-dE), "heal");
          if (dP > 0) { floater(pp, "-" + fm(dP), "dmg" + (dP >= HP() * 0.25 ? " big" : "")); pp.classList.add("fx-shake", "fx-flash"); }
          else if (dP < 0) floater(pp, "+" + fm(-dP), "heal");
        }
      } catch (_) {}
      return r;
    };
  }

  /* ================= 六、成年确认（首次进入） ================= */
  function ageGate() {
    if (LS.get("xxAdultOk", "") === "1") return;
    var box = document.createElement("div");
    box.id = "ageGate";
    box.innerHTML = "<div class=\"ag-box\"><h3>入红尘之前</h3>" +
      "<p>《九天仙途·红尘卷》含成人向的情感与亲密描写，仅面向年满 18 周岁的玩家。</p>" +
      "<p>作中人物均为成年人，亲密情节皆出于两情相悦；描写尺度可在「更多 → 情趣尺度」随时调整。</p>" +
      "<div class=\"ag-btns\"><button id=\"agNo\" class=\"btn-ghost\">我未成年，离开</button><button id=\"agYes\" class=\"btn-primary\">我已年满 18 岁</button></div></div>";
    document.body.appendChild(box);
    document.getElementById("agYes").onclick = function () { LS.set("xxAdultOk", "1"); box.parentNode.removeChild(box); };
    document.getElementById("agNo").onclick = function () {
      box.querySelector(".ag-box").innerHTML = "<h3>缘分未到</h3><p style=\"text-align:center\">此卷暂不为你开启，待成年之后再来。</p>";
    };
  }
  if (document.readyState === "complete") ageGate(); else W.addEventListener("load", ageGate);

  W.JT21 = {
    eroLabel: function () { return ERO_LB[eroLv()].split("·")[0]; },
    cycleEro: function () { var v = eroLv() % 3 + 1; LS.set("xxEro", String(v)); applyEro(); return ERO_LB[v]; },
    autoAdvN: autoAdvN, autoAdvLabel: autoAdvLabel, cycleAutoAdv: cycleAutoAdv, autoAdvRun: autoAdvRun,
    openLeisureHub: openLeisureHub, leisureSummary: leisureSummary, leisureNode: leisureNode,
    openMemo: openMemo, memoSummary: memoSummary, ACTS: ACTS,
    /* 供后续扩展包复用的公共能力 */
    eroLv: eroLv, isFem: isFem, femIds: femIds, archOf: archOf, nameOf: nameOf, sealOf: sealOf, blocked: blocked, husbNear: husbNear,
    memoProviders: [], memoCounters: [], LS: LS
  };
})(window);
