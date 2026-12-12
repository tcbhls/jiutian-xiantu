/* ==== js/ext/jt22-achievements.js ==== */
/* 成就录：43 项里程碑，达成后到「更多 → 成就录」领取灵石与属性奖励。
 * 新增一项成就：往 LIST 里加一行 { k 唯一标识, c 分类, n 名称, d 条件说明, chk 判定函数, g 灵石, st [属性, 点数], life 寿元 }。
 * 存档字段：G.ach = { k: 1 已领取 }，G.achSeen = { k: 1 已提示 }。
 */
(function (W) {
  "use strict";
  if (typeof NPC !== "object" || typeof nd !== "function") return;
  var J = W.JT21 || null;

  function femFav(min) {
    if (!J) return 0;
    var n = 0; J.femIds().forEach(function (id) { try { if (fv(id) >= min) n++; } catch (_) {} });
    return n;
  }
  function memoN() { var m = G.memo || {}, n = 0; Object.keys(m).forEach(function (id) { n += Object.keys(m[id] || {}).length; }); return n; }
  function hh() { return (W.JT22 && W.JT22.hehuan) || { totalDone: function () { return 0; }, totalCount: function () { return 0; }, maxLv: function () { return 0; } }; }
  function yy() { return (W.JT22 && W.JT22.yanyu) || { kinds: function () { return 0; }, total: 10 }; }
  function sl(x) { try { return SL(x || 0); } catch (_) { return 0; } }
  function zd() { try { return ZD(); } catch (_) { return 0; } }
  function storyDone() { try { return Object.keys((G.mainStory && G.mainStory.done) || {}).length; } catch (_) { return 0; } }
  function lives() { try { return lg(); } catch (_) { return 0; } }

  var CATS = { xl: "🧘 修行", zd: "⚔️ 战斗", jy: "⚗️ 技艺", jh: "🌏 江湖", hc: "💞 红尘" };
  var LIST = [
    { k: "r1", c: "xl", n: "筑基有成", d: "境界达到筑基", chk: function () { return RT() >= 1; }, g: 300 },
    { k: "r2", c: "xl", n: "金丹大道", d: "境界达到金丹", chk: function () { return RT() >= 2; }, g: 1000, st: ["悟性", 1] },
    { k: "r3", c: "xl", n: "元婴出窍", d: "境界达到元婴", chk: function () { return RT() >= 3; }, g: 3000, st: ["根骨", 1] },
    { k: "r4", c: "xl", n: "化神通玄", d: "境界达到化神", chk: function () { return RT() >= 4; }, g: 8000, st: ["道心", 1] },
    { k: "r6", c: "xl", n: "合体真君", d: "境界达到合体", chk: function () { return RT() >= 6; }, g: 30000, life: 20 },
    { k: "asc", c: "xl", n: "白日飞升", d: "飞升仙界", chk: function () { return !!G.ascended; }, g: 100000, st: ["机缘", 2] },
    { k: "tc8", c: "xl", n: "博采众长", d: "习得 8 门功法", chk: function () { return (G.tc || []).length >= 8; }, g: 600 },
    { k: "tc14", c: "xl", n: "万法皆通", d: "习得 14 门功法", chk: function () { return (G.tc || []).length >= 14; }, g: 4000, st: ["悟性", 1] },

    { k: "k1", c: "zd", n: "初战告捷", d: "斩敌 1 名", chk: function () { return (G.k || 0) >= 1; }, g: 50 },
    { k: "k30", c: "zd", n: "百战之身", d: "累计斩敌 30", chk: function () { return (G.k || 0) >= 30; }, g: 500 },
    { k: "k200", c: "zd", n: "千斩不殆", d: "累计斩敌 200", chk: function () { return (G.k || 0) >= 200; }, g: 3000, st: ["根骨", 1] },
    { k: "k1000", c: "zd", n: "万人敌", d: "累计斩敌 1000", chk: function () { return (G.k || 0) >= 1000; }, g: 20000, st: ["根骨", 2] },
    { k: "tw10", c: "zd", n: "初登妖塔", d: "镇妖塔达到 10 层", chk: function () { return (G.tw || 0) >= 10; }, g: 800 },
    { k: "tw30", c: "zd", n: "塔中豪杰", d: "镇妖塔达到 30 层", chk: function () { return (G.tw || 0) >= 30; }, g: 4000, st: ["悟性", 1] },
    { k: "tw60", c: "zd", n: "镇妖使", d: "镇妖塔达到 60 层", chk: function () { return (G.tw || 0) >= 60; }, g: 15000, st: ["道心", 1] },
    { k: "tw100", c: "zd", n: "百层登顶", d: "镇妖塔达到 100 层", chk: function () { return (G.tw || 0) >= 100; }, g: 60000, st: ["根骨", 2] },

    { k: "ax2", c: "jy", n: "丹道入门", d: "炼丹造诣达到 Lv2", chk: function () { return sl(G.ax) >= 2; }, g: 400 },
    { k: "ax4", c: "jy", n: "丹道大家", d: "炼丹造诣达到 Lv4", chk: function () { return sl(G.ax) >= 4; }, g: 3000, st: ["悟性", 1] },
    { k: "fx2", c: "jy", n: "器道入门", d: "锻造造诣达到 Lv2", chk: function () { return sl(G.fx) >= 2; }, g: 400 },
    { k: "fx4", c: "jy", n: "器道大家", d: "锻造造诣达到 Lv4", chk: function () { return sl(G.fx) >= 4; }, g: 3000, st: ["根骨", 1] },
    { k: "zd2", c: "jy", n: "阵道入门", d: "阵道达到 Lv2", chk: function () { return zd() >= 2; }, g: 400 },
    { k: "zd4", c: "jy", n: "阵道大家", d: "阵道达到 Lv4", chk: function () { return zd() >= 4; }, g: 3000, st: ["道心", 1] },

    { k: "sect", c: "jh", n: "名门弟子", d: "拜入任一宗门", chk: function () { return !!(G.f && G.f.sect); }, g: 300 },
    { k: "df", c: "jh", n: "安身立命", d: "开辟一处洞府", chk: function () { return !!G.df; }, g: 500 },
    { k: "pet", c: "jh", n: "灵兽相伴", d: "收服一只灵兽", chk: function () { return (G.pets || []).length >= 1 || !!(G.f && G.f.pet); }, g: 400 },
    { k: "g1w", c: "jh", n: "小有家资", d: "持有灵石 1 万", chk: function () { return (G.g || 0) >= 10000; }, st: ["机缘", 1] },
    { k: "g100w", c: "jh", n: "富甲一方", d: "持有灵石 100 万", chk: function () { return (G.g || 0) >= 1000000; }, st: ["机缘", 2] },
    { k: "own1", c: "jh", n: "名宝认主", d: "获得 1 件名宝", chk: function () { return (G.own || []).length >= 1; }, g: 1000 },
    { k: "own5", c: "jh", n: "藏宝大家", d: "获得 5 件名宝", chk: function () { return (G.own || []).length >= 5; }, g: 10000, st: ["机缘", 1] },
    { k: "ms3", c: "jh", n: "风云初起", d: "完成主线前 3 卷", chk: function () { return storyDone() >= 3; }, g: 2000 },
    { k: "ms9", c: "jh", n: "九卷终章", d: "完成全部 9 卷主线", chk: function () { return storyDone() >= 9; }, g: 50000, st: ["道心", 2] },
    { k: "re1", c: "jh", n: "再世为人", d: "经历过一次轮回", chk: function () { return lives() >= 1; }, st: ["机缘", 1] },

    { k: "f30", c: "hc", n: "初识红颜", d: "与 1 位红颜好感达到 30", chk: function () { return femFav(30) >= 1; }, g: 200 },
    { k: "f90x3", c: "hc", n: "红颜知己", d: "与 3 位红颜好感达到 90", chk: function () { return femFav(90) >= 3; }, g: 1500, st: ["魅力", 1] },
    { k: "f90x8", c: "hc", n: "群芳谱", d: "与 8 位红颜好感达到 90", chk: function () { return femFav(90) >= 8; }, g: 8000, st: ["魅力", 2] },
    { k: "dao", c: "hc", n: "缔结良缘", d: "与一位红颜结为道侣", chk: function () { return !!(G.f && G.f.dao); }, g: 2000 },
    { k: "memo1", c: "hc", n: "闲情初尝", d: "收录 1 段闲情回忆", chk: function () { return memoN() >= 1; }, g: 200 },
    { k: "memo25", c: "hc", n: "风月老手", d: "收录 25 段闲情回忆", chk: function () { return memoN() >= 25; }, g: 3000, st: ["魅力", 1] },
    { k: "hh1", c: "hc", n: "初试云雨", d: "修成合欢秘卷任意一式", chk: function () { return hh().totalDone() >= 1; }, g: 500 },
    { k: "hh6", c: "hc", n: "阴阳大成", d: "与同一位红颜修成全部六式", chk: function () { return hh().maxLv() >= 6; }, g: 10000, st: ["道心", 1] },
    { k: "hh30", c: "hc", n: "合欢宗师", d: "累计共参秘卷 30 次", chk: function () { return hh().totalCount() >= 30; }, g: 6000, st: ["魅力", 2] },
    { k: "yy5", c: "hc", n: "艳福不浅", d: "经历 5 种不同的艳遇", chk: function () { return yy().kinds() >= 5; }, g: 1500 },
    { k: "yyall", c: "hc", n: "阅尽春色", d: "经历全部艳遇情境", chk: function () { return yy().kinds() >= yy().total; }, g: 5000, st: ["机缘", 1] }
  ];

  function A() { G.ach = G.ach && typeof G.ach === "object" ? G.ach : {}; return G.ach; }
  function ok(a) { try { return !!a.chk(); } catch (_) { return false; } }
  function rwText(a) {
    var r = [];
    if (a.g) r.push("灵石+" + fm(a.g));
    if (a.st) r.push(a.st[0] + "+" + a.st[1]);
    if (a.life) r.push("寿元+" + a.life + "年");
    return r.join(" · ");
  }
  function claim(a) {
    var s = A();
    if (s[a.k] || !ok(a)) return false;
    s[a.k] = 1;
    if (a.g) { G.g += a.g; try { if (typeof recordEcon === "function") recordEcon("in", "成就奖励", a.g); } catch (_) {} }
    if (a.st) G.s[a.st[0]] = (G.s[a.st[0]] || 0) + a.st[1];
    if (a.life) G.lb = (G.lb || 0) + a.life;
    L("【成就·" + a.n + "】领取奖励：" + rwText(a) + "。", "g");
    return true;
  }
  function pending() { if (!G) return 0; var s = A(), n = 0; LIST.forEach(function (a) { if (!s[a.k] && ok(a)) n++; }); return n; }
  function doneN() { if (!G) return 0; var s = A(), n = 0; LIST.forEach(function (a) { if (s[a.k]) n++; }); return n; }

  /* 每次界面刷新前扫描一遍，新达成的在日志里提示一次 */
  function scan() {
    if (!G) return;
    var seen = G.achSeen = G.achSeen && typeof G.achSeen === "object" ? G.achSeen : {};
    LIST.forEach(function (a) {
      if (seen[a.k] || !ok(a)) return;
      seen[a.k] = 1;
      if (!A()[a.k]) L("【成就达成】「" + a.n + "」——" + a.d + "。到「更多 → 成就录」领取：" + rwText(a), "g");
    });
  }
  var origUi = W.ui;
  if (typeof origUi === "function") W.ui = function () { try { scan(); } catch (_) {} return origUi.apply(this, arguments); };

  function open(cat) {
    var s = A(), cats = Object.keys(CATS);
    cat = cat || W._achCat || "all";
    W._achCat = cat;
    var seg = "<div class=\"seg\" style=\"margin-top:8px\">" + [["all", "全部"]].concat(cats.map(function (c) { return [c, CATS[c]]; })).map(function (x) {
      return "<span class=\"" + (cat === x[0] ? "on" : "") + "\" data-i=\"" + act(function () { open(x[0]); }) + "\">" + x[1] + "</span>";
    }).join("") + "</div>";
    var node = nd("<b>🏅 成就录</b> <small class=\"tg\">" + doneN() + "/" + LIST.length + "</small><br><small class=\"mu\">达成里程碑后点击领取奖励。待领取 <b class=\"ac\">" + pending() + "</b> 项。</small>" + seg, null,
      [["一键领取（" + pending() + "）", function () { var n = 0; LIST.forEach(function (a) { if (claim(a)) n++; }); if (!n) L("暂无可领取的成就奖励。", "mu"); open(cat); return "KEEP"; }, !pending(), { cls: "btn-primary" }],
       ["返回", function () { return 0; }]]);
    var rank = function (a) { return s[a.k] ? 2 : ok(a) ? 0 : 1; };
    node.cards = LIST.filter(function (a) { return cat === "all" || a.c === cat; }).sort(function (x, y) { return rank(x) - rank(y); }).map(function (a) {
      var got = !!s[a.k], can = !got && ok(a);
      return {
        title: (got ? "✓ " : can ? "🎁 " : "") + a.n, badge: got ? "已领取" : can ? "可领取" : "未达成",
        desc: a.d + "　<span class=\"" + (got ? "mu" : "g") + "\">" + rwText(a) + "</span>",
        dis: !can,
        fn: function () { claim(a); open(cat); return "KEEP"; }
      };
    });
    dg = node; ui();
  }

  W.JT22 = W.JT22 || {};
  W.JT22.ach = {
    open: function () { open("all"); },
    summary: function () { var p = pending(); return p ? "🎁 " + p + " 项可领" : doneN() + "/" + LIST.length; },
    pending: pending, LIST: LIST
  };
})(window);
