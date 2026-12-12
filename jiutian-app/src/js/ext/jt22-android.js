/* ==== js/ext/jt22-android.js ==== */
/* 安卓壳桥接。在浏览器里打开时 window.JTNative 不存在，本文件除了定义 JT_BACK 外什么都不做。
 * 壳 → 页面：返回键时调用 window.JT_BACK()，返回 true 表示页面已处理；false 则由壳提示“再按一次退出”。
 * 页面 → 壳：JTNative.saveFile(文件名, 文本) 调起系统“保存到…”；JTNative.copy(文本) 写剪贴板；JTNative.toast(文本)。
 */
(function (W) {
  "use strict";

  /* 返回键：逐层关闭浮层 → 回行动页 → 交还给壳 */
  W.JT_BACK = function () {
    try {
      if (document.getElementById("ageGate")) return false;
      if (typeof G === "undefined" || !G) return false;
      if (G.e) return true;                                   /* 战斗中不响应返回键 */
      if (cur) { if (cur.c && cur.c.length > 1) return true; cur = null; ui(); return true; }
      if (dg) { dg = null; ui(); return true; }
      if (shop) { shop = 0; ui(); return true; }
      if (idt) { idt = null; ui(); return true; }
      if (tab !== 0) { goBack(); return true; }
      try { sv(); } catch (_) {}
      return false;
    } catch (_) { return false; }
  };

  var N = W.JTNative;
  if (!N) return;
  document.documentElement.classList.add("in-app");

  /* 存档页：把“下载 .json”和“复制存档码”换成原生实现（WebView 里 blob 下载与 execCommand 不可靠） */
  var origSave = W.saveUI;
  if (typeof origSave === "function") {
    W.saveUI = function () {
      var r = origSave.apply(this, arguments);
      try {
        r[1] = r[1].map(function (a) {
          var lb = String(a[0] || "");
          if (lb.indexOf("下载 .json") >= 0) {
            return ["导出存档文件", function () {
              try { N.saveFile("九天仙途_" + (G.n || "存档") + "_槽" + G.slot + ".json", JSON.stringify(G)); L("已调起系统保存，选好位置即可导出。", "g"); }
              catch (e) { L("导出失败，请改用“复制存档码”。", "r"); }
              ui();
            }, a[2], a[3]];
          }
          if (lb.indexOf("复制存档码") >= 0) {
            return ["复制存档码", function () {
              try { N.copy(exp()); L("存档码已复制到剪贴板。", "g"); } catch (e) { L("复制失败，请长按文本框手动复制。", "r"); }
              ui();
            }, a[2], a[3]];
          }
          return a;
        });
      } catch (_) {}
      return r;
    };
  }
})(window);
