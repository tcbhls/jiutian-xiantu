/* ==== js/ext/jt22-hehuan.js ==== */
/* 合欢秘卷：与好感 ≥120 的红颜共参六式双修。
 * 玩法：每人每月一次；选「式」+ 选「节奏」。节奏合她心意 → 契合 +2，否则 +1；契合攒满解锁下一式。
 * 奖励：修为、气血灵力回满、好感；每式首次修成另有灵石，第六式首成永久道心 +1。
 * 存档字段：G.hh[id] = { lv 已解锁到第几式(0-5), xp 当前契合, m 上次月份, n 累计次数, done{式:次数}, pref 是否已摸清喜好 }
 * 文本见 js/data/hehuan_text.js；尺度跟随「情趣尺度」。
 */
(function (W) {
  "use strict";
  if (!W.JT21 || !W.HEHUAN_TEXT || typeof NPC !== "object") return;
  var J = W.JT21, HT = W.HEHUAN_TEXT, STAGES = HT.STAGES, PACE = HT.PACE;
  var NEED_FAV = 120;

  function HH(id) {
    G.hh = G.hh && typeof G.hh === "object" ? G.hh : {};
    var h = G.hh[id];
    if (!h || typeof h !== "object") h = G.hh[id] = { lv: 0, xp: 0, m: -1, n: 0, done: {}, pref: 0 };
    h.done = h.done || {};
    return h;
  }
  function peek(id) { return (G.hh && G.hh[id]) || { lv: 0, xp: 0, m: -1, n: 0, done: {}, pref: 0 }; }
  function xpNeed(lv) { return 2 * (lv + 1); }
  function used(id) { return peek(id).m === G.m; }
  function prefOf(id) { return HT.PREF[J.archOf(id)] || "soft"; }
  function paceName(k) { for (var i = 0; i < PACE.length; i++) if (PACE[i].k === k) return PACE[i].n; return k; }
  function fill(t, id) { return String(t).replace(/\{p\}/g, J.nameOf(id)); }
  function conMul() { try { return (typeof conB === "function" && (conB("hehuan") || conB("yang"))) ? 1.5 : 1; } catch (_) { return 1; } }

  function sceneHtml(id, si, paceK, replay) {
    var st = STAGES[si], lv = J.eroLv(), out = "";
    out += fill(st.lead, id);
    if (lv <= 1) return "<div class=\"lz-scene\">" + out + "<span class=\"lz-tail\">（红烛摇曳，帐幔低垂。余下的，便是只属于两个人的事了。）</span></div>";
    if (paceK) {
      var p = PACE.filter(function (x) { return x.k === paceK; })[0];
      if (p) out += "<br><br>" + (paceK === prefOf(id) ? p.ok : p.no);
    }
    var xh = lv >= 3 && W.JT_XTEXT && JT_XTEXT.hehuan && JT_XTEXT.hehuan[st.k];
    out += "<br><br>" + fill(xh || st.heat, id);
    var tail = "";
    if (lv >= 3) { var r = (HT.REACT[J.archOf(id)] || HT.REACT.wn)[si]; if (r) tail += "<span class=\"lz-tail\">" + fill(r, id) + "</span>"; }
    var sig = "";
    try { if (!replay && W.ERO_SCENES && ERO_SCENES._SIG && ERO_SCENES._SIG[id]) sig = "<span class=\"lz-pre\" style=\"margin-top:9px\">" + ERO_SCENES._SIG[id] + "</span>"; } catch (_) {}
    return "<div class=\"lz-scene\">" + out + tail + sig + "</div>";
  }

  function finish(id, si, paceK) {
    var why = J.blocked(id);
    if (why) return nd(why + "。", id);
    if (used(id)) return nd(J.nameOf(id) + "按住你的手，眼波流转：“一月一回是秘卷的规矩，贪多伤身。”", id);
    var h = HH(id), st = STAGES[si], match = paceK === prefOf(id);
    h.m = G.m; h.n = (h.n || 0) + 1;
    var first = !h.done[st.k]; h.done[st.k] = (h.done[st.k] || 0) + 1;
    var gain = match ? 2 : 1, lvUp = "";
    if (h.lv < STAGES.length - 1) {
      h.xp += gain;
      if (h.xp >= xpNeed(h.lv)) { h.xp -= xpNeed(h.lv); h.lv++; lvUp = "契合精进，悟得第" + "一二三四五六".charAt(h.lv) + "式「" + STAGES[h.lv].n + "」！"; }
    }
    if (!match) h.pref = 1;                                   /* 试错一次后，摸清她的喜好 */
    var mul = conMul(), pct = (0.05 + 0.015 * si) * mul;
    var x0 = G.x; try { gx(Math.floor(NEED() * pct)); } catch (_) {}
    G.hp = HP(); G.mp = MP();
    var extra = [];
    if (first) {
      var g = Math.floor(60 * Math.pow(1.8, RT()) * (si + 1));
      G.g += g; extra.push("首成此式 · 灵石+" + fm(g));
      if (si === STAGES.length - 1) { G.s.道心 += 1; extra.push("阴阳大合 · 道心永久+1"); }
      try { addBio("合欢秘卷", "与" + J.nameOf(id) + "修成「" + st.n + "」。"); } catch (_) {}
    }
    var favStr = ""; try { favStr = af(id, 6) || ""; } catch (_) {}
    L("【合欢·" + st.n + "】你与" + J.nameOf(id) + "共参秘卷，真元交融，修为精进。" + favStr, "g");
    if (lvUp) L("【合欢秘卷】" + lvUp, "g");
    var bar = h.lv < STAGES.length - 1 ? "契合 " + h.xp + "/" + xpNeed(h.lv) : "六式俱全";
    var rw = "修为+" + Math.round(pct * 100) + "%" + (mul > 1 ? "（体质加成）" : "") + " · 气血灵力全满 · 契合+" + (h.lv < STAGES.length - 1 || lvUp ? gain : 0) + "（" + bar + "）" +
      (extra.length ? " · " + extra.join(" · ") : "") + " " + favStr +
      (lvUp ? "<br><b>" + lvUp + "</b>" : "") +
      (!match ? "<br><span class=\"mu\">她似乎更受用「" + paceName(prefOf(id)) + "」。</span>" : "");
    return nd("<div class=\"ev-hd\">☯ 合欢秘卷 · " + st.n + "</div>" + sceneHtml(id, si, paceK) + "<span class=\"lz-rw\">" + rw + "</span>", id,
      [["返回" + J.nameOf(id), function () { return nRoot(id); }], ["告辞", function () { return 0; }]]);
  }

  function paceNode(id, si) {
    var h = peek(id), st = STAGES[si];
    var node = nd("<b>☯ " + st.n + " · " + J.nameOf(id) + "</b><br><small class=\"mu\">" + st.d + "<br>选一种节奏。合她心意则契合翻倍" +
      (h.pref ? "——你已摸清，她最受用「<b class=\"ac\">" + paceName(prefOf(id)) + "</b>」。" : "；不合也无妨，试过一回便知她的喜好。") + "</small>", id,
      [["换一式", function () { return node0(id); }], ["告辞", function () { return 0; }]]);
    node.cards = PACE.map(function (p) {
      return { title: p.n, badge: h.pref && p.k === prefOf(id) ? "她的喜好" : "", desc: p.d, fn: function () { return finish(id, si, p.k); } };
    });
    return node;
  }

  function node0(id) {
    var h = peek(id), f = fv(id), why = J.blocked(id), u = used(id);
    var tip = why ? why + "。" : f < NEED_FAV ? "情分未到（需好感 " + NEED_FAV + "，当前 " + f + "）。" : u ? "本月已共参过秘卷，下月再来。" : "每人每月一次，不耗时日。";
    var node = nd("<b>☯ 合欢秘卷 · " + J.nameOf(id) + "</b><br><small class=\"mu\">阴阳双修之法，共六式，由浅入深。" + tip +
      "<br>已悟 " + (h.lv + 1) + "/6 式" + (h.lv < STAGES.length - 1 ? " · 契合 " + h.xp + "/" + xpNeed(h.lv) : " · 六式俱全") + " · 累计 " + (h.n || 0) + " 次</small>", id,
      [["返回" + J.nameOf(id), function () { return nRoot(id); }], ["告辞", function () { return 0; }]]);
    node.cards = STAGES.map(function (st, i) {
      var lock = i > h.lv;
      return {
        title: "第" + "一二三四五六".charAt(i) + "式 · " + st.n,
        badge: lock ? "未悟" : (h.done[st.k] ? "已修" + h.done[st.k] + "次" : "新"),
        desc: lock ? "契合精进后自然领悟。" : st.d + "　<span class=\"g\">修为+" + Math.round((0.05 + 0.015 * i) * 100) + "% · 好感+6</span>",
        dis: lock || u || !!why || f < NEED_FAV,
        fn: function () { return paceNode(id, i); }
      };
    });
    return node;
  }

  /* 入口一：挂进每位女修的对话选项 */
  function hookOps() {
    J.femIds().forEach(function (id) {
      var N = NPC[id];
      if (!N || typeof N.op !== "function" || N._hhHook) return;
      N._hhHook = 1;
      var orig = N.op;
      N.op = function () {
        var out = orig.apply(this, arguments) || [];
        try {
          if (G && fv(id) >= NEED_FAV && !J.blocked(id)) out.push(["【合欢】共参秘卷" + (used(id) ? "（本月已修）" : ""), function () { return node0(id); }]);
        } catch (_) {}
        return out;
      };
    });
  }
  hookOps();
  W.addEventListener("load", hookOps);

  /* 入口二：「更多」里的总览 */
  function eligible() {
    return J.femIds().filter(function (id) { try { return fv(id) >= NEED_FAV && !NDEAD(id); } catch (_) { return false; } })
      .sort(function (a, b) { return (peek(b).lv - peek(a).lv) || (fv(b) - fv(a)); });
  }
  function openHub() {
    var list = eligible();
    var node = nd("<b>☯ 合欢秘卷</b><br><small class=\"mu\">与好感 " + NEED_FAV + " 以上的红颜共参阴阳双修六式。每人每月一次，需与她同处一城。节奏合她心意，契合涨得更快。</small>" +
      (list.length ? "" : "<br><br><small>尚无可共参秘卷的红颜。先把情分处到 " + NEED_FAV + "——「闲情雅趣」是最快的路。</small>"),
      null, [["返回", function () { return 0; }]]);
    node.cards = list.map(function (id) {
      return {
        rawHtml: function (runOpt) {
          var h = peek(id), here = npcLoc(id) === G.loc, u = used(id), why = J.blocked(id), can = here && !u && !why;
          var dots = STAGES.map(function (s, i) { return i <= h.lv ? (h.done[s.k] ? "●" : "◐") : "○"; }).join("");
          var st = why ? why : !here ? "在" + npcLoc(id) : u ? "本月已修" : "可共参 ›";
          return "<div class=\"row\" style=\"display:block;padding:9px 11px;margin-bottom:6px" + (can ? "" : ";opacity:.6;cursor:default") + "\" " +
            (can ? "data-i=\"" + act(runOpt(function () { return node0(id); })) + "\"" : "") + ">" +
            "<div class=\"lz-row\"><div class=\"npc-seal fem\">" + J.sealOf(id) + "</div><div class=\"lz-info\"><b>" + J.nameOf(id) + "</b> <span class=\"lz-dots\">" + dots + "</span>" +
            "<small>好感 " + fv(id) + " · 累计 " + (h.n || 0) + " 次" + (h.pref ? " · 喜「" + paceName(prefOf(id)) + "」" : "") + "</small></div>" +
            "<i class=\"" + (can ? "ac" : "mu") + "\" style=\"font-style:normal;font-size:12.5px\">" + st + "</i></div></div>";
        }
      };
    });
    dg = node; ui();
  }
  function summary() {
    try {
      var l = eligible(); if (!l.length) return "好感" + NEED_FAV + "开启";
      return l.filter(function (id) { return !used(id); }).length + "/" + l.length + " 人可修";
    } catch (_) { return "阴阳双修"; }
  }
  function totalDone() { var n = 0; try { Object.keys(G.hh || {}).forEach(function (id) { n += Object.keys((G.hh[id] || {}).done || {}).length; }); } catch (_) {} return n; }
  function totalCount() { var n = 0; try { Object.keys(G.hh || {}).forEach(function (id) { n += (G.hh[id] || {}).n || 0; }); } catch (_) {} return n; }
  /* 与单个红颜修成的式数，取最高者 */
  function maxLv() { var n = 0; try { Object.keys(G.hh || {}).forEach(function (id) { n = Math.max(n, Object.keys((G.hh[id] || {}).done || {}).length); }); } catch (_) {} return n; }

  /* 已修成的式收入「红尘回忆」 */
  J.memoCounters.push(totalDone);
  J.memoProviders.push(function () {
    var cards = [];
    Object.keys(G.hh || {}).forEach(function (id) {
      if (!NPC[id]) return;
      var h = G.hh[id];
      STAGES.forEach(function (st, i) {
        if (!h.done || !h.done[st.k]) return;
        cards.push({
          title: "☯ " + J.nameOf(id) + " · " + st.n, badge: "×" + h.done[st.k], desc: st.d,
          fn: function () {
            return nd("<div class=\"ev-hd\">☯ " + st.n + " · 重温</div>" + sceneHtml(id, i, null, true), null,
              [["回到回忆录", function () { J.openMemo(); return "KEEP"; }], ["合上", function () { return 0; }]]);
          }
        });
      });
    });
    return cards;
  });

  W.JT22 = W.JT22 || {};
  W.JT22.hehuan = { openHub: openHub, summary: summary, node: node0, totalDone: totalDone, totalCount: totalCount, maxLv: maxLv, STAGES: STAGES, NEED_FAV: NEED_FAV };
})(window);
