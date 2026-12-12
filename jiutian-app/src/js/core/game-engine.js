/* ==== js/core/game-engine.js ==== */
/**
 * @file game-engine.js
 * @description 游戏主引擎：角色创建启动、生死轮回、全局 UI 调度与模块初始化
 */
(function (W) {
  "use strict";

  W.selCon = "凡胎俗骨";
  W.selOrg = "山村少年";
  W.selPath = "剑修";
  W.allocS = { 悟性: 0, 根骨: 0, 机缘: 0, 道心: 0, 魅力: 0 };
  W.LEG = null;
  W.seenLc = 0;
  W._retTab = 0;
  W._moreScroll = 0;
  W._toastTimer = null;

  /* 从当前页进入子页面，记录来源与滚动位置以便逐层返回 */
  W.openSub = function (targetTab, fromTab) {
    let curT = fromTab != null ? fromTab : tab;
    if (curT === 10) {
      let pnEl = $("#pn");
      if (pnEl) W._moreScroll = pnEl.scrollTop || 0;
    }
    W._retTab = curT;
    tab = targetTab;
    dg = null; idt = null; shop = 0;
    ui();
  };

  /* 逐层返回来源页面，无来源时回行动主屏 */
  W.goBack = function () {
    let dst = (W._retTab != null && W._retTab !== tab) ? W._retTab : 0;
    W._retTab = dst === 10 ? 0 : 0;
    tab = dst;
    dg = null; idt = null; shop = 0;
    ui();
  };

  /* 非阻塞行动反馈轻量浮窗 */
  W.showToast = function (msg, cls) {
    let el = $("#toast");
    if (!el || !msg) return;
    el.className = "show" + (cls ? " " + cls : "");
    el.innerHTML = msg;
    if (W._toastTimer) clearTimeout(W._toastTimer);
    W._toastTimer = setTimeout(() => { el.className = ""; }, 2300);
  };

  /* 主题切换：支持 auto（跟随系统）/ light（宣纸日间）/ dark（护眼夜间），同步安卓状态栏颜色 */
  W.getThemeMode = function () {
    try { return localStorage.getItem("xxTheme") || "auto"; } catch (_) { return "auto"; }
  };
  W.getThemeLabel = function () {
    let m = getThemeMode();
    return m === "dark" ? "夜间护眼" : m === "light" ? "宣纸日间" : "跟随系统";
  };
  W.applyTheme = function (mode) {
    let m = mode || getThemeMode();
    let root = document.documentElement;
    if (m === "light" || m === "dark") root.setAttribute("data-theme", m);
    else root.removeAttribute("data-theme");
    let meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      let isDark = m === "dark" || (m === "auto" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
      meta.setAttribute("content", isDark ? "#14120f" : "#8b4513");
    }
  };
  W.cycleTheme = function () {
    let m = getThemeMode();
    let nx = m === "auto" ? "dark" : m === "dark" ? "light" : "auto";
    try { localStorage.setItem("xxTheme", nx); } catch (_) {}
    applyTheme(nx);
    return getThemeLabel();
  };

  /* 背包搜索输入处理：重绘后保持焦点与光标位置 */
  W.onInvSearch = function (el) {
    let pos = el.selectionStart != null ? el.selectionStart : el.value.length;
    invQ = el.value;
    ui();
    let nx = $("#invSearch");
    if (nx) {
      nx.focus();
      try { nx.setSelectionRange(pos, pos); } catch (_) {}
    }
  };

  W.adjStat = function (k, d) {
    let el = $("#nm");
    if (el) nv = el.value;
    let con = CONSTITUTIONS[selCon] || Object.values(CONSTITUTIONS)[0];
    let used = Object.values(allocS).reduce((a, b) => a + b, 0);
    let rem = Math.max(0, con.pts - used);
    if (d > 0) {
      let step = Math.min(d, rem);
      if (step <= 0) return;
      allocS[k] += step;
    } else if (d < 0) {
      let step = Math.min(-d, allocS[k]);
      if (step <= 0) return;
      allocS[k] -= step;
    }
    create();
  };

  W.selPathFn = function (p) {
    let el = $("#nm");
    if (el) nv = el.value;
    if (PATHS[p]) selPath = p;
    create();
  };

  W.roll = function () {
    let x = Math.random();
    return x < 0.03 ? "天灵根" : x < 0.1 ? "雷灵根" : x < 0.24 ? pick(["金雷灵根", "水木灵根", "火木灵根", "金土灵根"]) : x < 0.42 ? "伪灵根" : pick(["金", "木", "水", "火", "土"]) + "灵根";
  };

  W.getReincHist = function () {
    try {
      let arr = JSON.parse(localStorage.getItem("xxReincHist") || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  };

  W.applyLeg = function () {
    if (!LEG) return;
    G.g += LEG.g;
    G.s.机缘 += 1;
    if (LEG.t && T[LEG.t] && !G.tc.includes(LEG.t)) G.tc.push(LEG.t);
    G.leg = LEG.n;
    /* 单世唯一的随机轮回天赋（绝不跨多世无限叠加属性） */
    if (LEG.talent && typeof REINC_TALENTS !== "undefined" && REINC_TALENTS[LEG.talent]) {
      let rt = REINC_TALENTS[LEG.talent];
      G.reincTalent = LEG.talent;
      if (rt.s) Object.entries(rt.s).forEach(([k, v]) => { G.s[k] = (G.s[k] || 5) + v; });
      if (rt.ax) G.ax = (G.ax || 0) + rt.ax;
      if (rt.fx) G.fx = (G.fx || 0) + rt.fx;
    }
    if (LEG.clanName) {
      G.clanLegacy = LEG.clanName;
      G.g += 150;
      add("d:培元:0", 2);
      L(`【家族道统】作为「${LEG.clanName}」后裔降世，祖祠暗中送来灵石150与培元丹×2！`, "g");
    }
    if (LEG.align === "正道") G.rp.正道 += 10;
    else if (LEG.align === "魔道") G.rp.魔道 += 10;

    /* 深度跨世轮回因果：前世宗门重入 / 前世高徒护道成师 / 前世宿敌跨世追杀 */
    if (LEG.prevSect && LEG.prevSect.name) {
      if (LEG.prevSect.custom) {
        G.customSect = Object.assign({}, LEG.prevSect.custom);
        restoreCustomSect(G.customSect);
      }
      if (SECTS[LEG.prevSect.name]) {
        G.f.sect = 1;
        G.sectName = LEG.prevSect.name;
        G.sr = 1;
        G.sc = (G.sc || 0) + 100;
        G.st = (G.st || 0) + 100;
        L(`【宗门传承】你转世归来，按宿命指引重新拜入前世旧宗【${LEG.prevSect.name}】门下修行，获赠贡献100！`, "g");
      }
    }
    if (LEG.prevDisciple) {
      G.masterDisciple = LEG.prevDisciple;
      let giftG = gg(1, 2);
      let ltMsg = lt();
      L(`【跨世师徒】昔日高徒「${LEG.prevDisciple}」今已成一代太上护道长老！推演出先师转世后特来接引，赠护身【${giftG}】并传${ltMsg}！`, "g");
      addBio("跨世师徒", `前世徒弟「${LEG.prevDisciple}」修成大能，反哺护道授艺。`);
    }
    if (LEG.prevNemesis) {
      G.nemesis = Array.isArray(G.nemesis) ? G.nemesis : [];
      G.nemesis.push({ n: LEG.prevNemesis + "（跨世宿敌）", lv: Math.max(4, G.lv + 4), crossLife: 1 });
      L(`【宿世血仇】前世宿敌「${LEG.prevNemesis}」感应到你的轮回真灵波动，发誓跨世前来追杀！`, "r");
    }

    L("【转世】前世「" + LEG.n + "」的残念犹存：得灵石" + fm(LEG.g) + "、机缘+1" + (LEG.talent ? "，觉醒唯一轮回天赋【" + LEG.talent + "】" : "") + (LEG.t ? "，并记起术法《" + LEG.t + "》" : "") + "。", "g");
    addBio("前世觉醒", "觉醒前世「" + LEG.n + "」之遗泽" + (LEG.talent ? `（天赋：${LEG.talent}）` : "") + "。");
    try { localStorage.removeItem("xxD" + LEG.i); } catch (e) {}
    LEG = null;
  };

  W.start = function (o) {
    let O = ORG[o] || Object.values(ORG)[0];
    let conKey = CONSTITUTIONS[selCon] ? selCon : Object.keys(CONSTITUTIONS)[0];
    selCon = conKey;
    let C = CONSTITUTIONS[conKey];
    let P = PATHS[selPath] || PATHS["剑修"];
    let b = Math.min(lg(), 5), s = O.s || {};
    let nmVal = ($("#nm") && $("#nm").value) || nv || "无名子";

    let initTc = [TS[rr] || "御剑术"];
    (P.startSkills || []).forEach((sk) => { if (T[sk] && !initTc.includes(sk)) initTc.push(sk); });
    if (O.t && T[O.t] && !initTc.includes(O.t)) initTc.push(O.t);
    if (C.eff && C.eff.sword && !initTc.includes("御剑术")) initTc.push("御剑术");

    G = {
      v: SCHEMA,
      slot,
      n: nmVal,
      r: rr,
      o,
      con: selCon,
      path: selPath,
      lv: 0,
      x: 0,
      m: 0,
      hp: 1,
      mp: 1,
      s: {
        悟性: 5 + b + (s.悟性 || 0) + (C.s.悟性 || 0) + allocS.悟性,
        根骨: 5 + (s.根骨 || 0) + (C.s.根骨 || 0) + allocS.根骨,
        机缘: 5 + (rr === "伪灵根" ? 3 : 0) + (s.机缘 || 0) + (C.s.机缘 || 0) + allocS.机缘,
        道心: 8 + (s.道心 || 0) + (C.s.道心 || 0) + allocS.道心 + ((P.bon && P.bon.dx) || 0),
        魅力: 5 + (s.魅力 || 0) + (C.s.魅力 || 0) + allocS.魅力
      },
      g: O.g || 40,
      loc: "青云镇",
      inv: Object.assign({ "d:回春:0": 2 }, O.inv || {}),
      tc: initTc,
      rp: Object.assign({ 正道: 0, 魔道: 0, 妖族: 0, 佛门: 0 }, O.rp, C.rp),
      f: {},
      npc: {},
      eq: { w: null, a: null, b: null },
      gear: [],
      ms: null,
      af: 0,
      k: 0,
      buff: 0,
      log: [],
      bio: [],
      worldEvents: [],
      worldHist: [],
      ax: O.ax || 0,
      tm: C.eff && C.eff.sword ? { 御剑术: 25 } : {}
    };

    if (O.gear) gg(0, 1);
    G.wSeed = (Date.now() ^ (nmVal.length * 997 + 13579)) >>> 0;
    if (typeof ensureNpcSim === "function") ensureNpcSim();
    if (typeof spawnWorldEvent === "function") spawnWorldEvent();
    G.hp = HP();
    G.mp = MP();
    rr = null;
    nv = "";
    allocS = { 悟性: 0, 根骨: 0, 机缘: 0, 道心: 0, 魅力: 0 };

    L(`你携【${selCon}】以「${o}」之身于青云镇醒来，拜入${selPath}一脉，年方十八，灵根初显。仙路漫漫，自此起步。`, "mu");
    addBio("初入仙途", `年十八，携【${selCon}】踏上【${selPath}】大道。`);
    applyLeg();
    tab = 0;
    ui();
  };

  W.die = function (m, w) {
    let n = lg() + (w ? 2 : 1), sl = G.slot, kept = 0;
    try { localStorage.setItem("xxL", n); } catch (e) {}
    let a = Math.floor(18 + G.m / 12), r = rn(), k = G.k, nm_ = G.n;
    /* 追加保留历世轮回档案，不覆盖前世记录 */
    try {
      let rh = getReincHist();
      rh.push({ gen: rh.length + 1, n: nm_, r, path: G.path || "散修", age: a, k, win: !!w, at: Date.now() });
      localStorage.setItem("xxReincHist", JSON.stringify(rh.slice(-20)));
    } catch (e) {}
    try {
      localStorage.setItem("xxD" + sl, JSON.stringify({ why: m, w: !!w, at: Date.now(), G }));
      kept = 1;
      localStorage.removeItem(SK(sl));
    } catch (e) {}
    G = null;
    cur = null;
    dg = null;
    document.body.className = "";
    $("#tb").style.display = "none";
    ["#fc", "#sc", "#ml", "#lg"].forEach((x) => { $(x).innerHTML = ""; });
    $("#st").innerHTML = `<div class="cd"><h2>${w ? "大道圆满" : "身死道消"}</h2><p>${m}</p><p>道号「${nm_}」，${w ? "于" + a + "岁功德圆满" : "享年" + a + "岁，止步于" + r}，一生斩敌${k}。</p><p>残魂入轮回，已载入轮回道碑，来世将觉醒唯一轮回天赋。</p>${kept ? `<p><small>此身已存为槽${sl}的“轮回存档”：可回看生平、创立家族传承或转世重修。</small></p>` : `<p class="r"><small>本机存储写入失败，未能保存轮回存档；原槽位存档保留未删。</small></p>`}</div>`;
    $("#pn").innerHTML = "";
    AB([["查看轮回存档", () => deadUI(sl), !kept], ["重入轮回", home]]);
    return 1;
  };

  W.deadUI = function (i) {
    let d = ldD(i);
    if (!d) return home();
    let g = d.G, a = Math.floor(18 + g.m / 12);
    let eq = ["w", "a", "b"].map((k) => g.eq[k] && g.eq[k].n).filter(Boolean);
    let lg_ = Math.min(5000, Math.floor(g.g * 0.1));
    let lt_ = g.tc.find((t) => t !== (TS[g.r] || "御剑术"));
    let tKeys = typeof REINC_TALENTS !== "undefined" ? Object.keys(REINC_TALENTS) : [];
    let randTalent = tKeys.length ? pick(tKeys) : null;
    let align = (g.rp && g.rp.魔道 > (g.rp.正道 || 0)) ? "魔道" : "正道";
    let rh = getReincHist().slice(-5).reverse();
    let prevSect = g.customSect
      ? { name: g.customSect.name, custom: g.customSect }
      : (g.f && g.f.sect && g.sectName ? { name: g.sectName } : null);
    let prevDisciple = (g.sectSim && Array.isArray(g.sectSim.disciples) && g.sectSim.disciples.length)
      ? g.sectSim.disciples.slice().sort((x, y) => y.lv - x.lv)[0].name
      : null;
    let prevNemesis = (Array.isArray(g.nemesis) && g.nemesis.length)
      ? g.nemesis[0].n
      : (Array.isArray(g.killedNpcs) && g.killedNpcs.length ? g.killedNpcs[0] + "之门人" : null);

    $("#pn").innerHTML = `<div class="cd"><b>轮回存档 · 槽${i}</b><br>道号「${g.n}」 ${g.r} · ${g.path || "散修"} · ${R[Math.min(11, g.lv >> 2)] + S[g.lv % 4]} · 享年${a}岁<br><small>${d.why}<br>斩敌${g.k}　灵石${fm(g.g)}　法器${g.gear.length}件<br>装备：${eq.join("、") || "无"}<br>术法：${g.tc.join("、")}<br>${new Date(d.at).toLocaleString()}</small></div>` +
      `<div class="cd"><small><b>转世重修</b>：在此槽开新角色，觉醒随机轮回天赋（如「${randTalent || "仙魂残印"}」）、继承灵石${fm(lg_)}（上限5000）${lt_ ? "、术法《" + lt_ + "》" : ""}；亦可留下家族道统让后人承荫！${prevSect ? "<br><b>跨世宗门因果</b>：可重新拜入前世「" + prevSect.name + "」" : ""}${prevDisciple ? " · 高徒「" + prevDisciple + "」将反哺护道" : ""}${prevNemesis ? " · 宿敌「" + prevNemesis + "」或跨世追杀" : ""}${d.w ? "" : "<br><b>重伤复生</b>：以此身归来，当前境界修为清零、灵石减半、道心-2。"}</small></div>` +
      (rh.length ? `<div class="cd"><b>历世轮回道碑（共${getReincHist().length}世）</b><br><small>${rh.map((x) => `第${x.gen}世「${x.n}」(${x.path}) · ${x.r} · 斩敌${x.k}`).join("<br>")}</small></div>` : "");

    AB([
      ["转世重修（觉醒天赋）", () => { LEG = { g: lg_, n: g.n, t: lt_, talent: randTalent, align, prevSect, prevDisciple, prevNemesis, i }; slot = i; create(); }],
      ["创立家族道统并转世", () => {
        let defClan = (g.n || "无名").slice(0, 2) + "氏仙族";
        let cIn = typeof prompt === "function" ? prompt("为后世传承家族/宗门赐名：", defClan) : defClan;
        let clanName = (cIn && cIn.trim() ? cIn.trim() : defClan).slice(0, 10);
        LEG = { g: lg_, n: g.n, t: lt_, talent: randTalent, clanName, align, prevSect, prevDisciple, prevNemesis, i };
        slot = i;
        create();
      }],
      ...(d.w ? [] : [["重伤复生", () => {
        if (!confirm("以重伤之躯复生？当前境界修为清零、灵石减半、道心-2。")) return;
        let s = d.G, age = 18 + s.m / 12, life = LIFE[Math.min(11, s.lv >> 2)] + (s.lb || 0);
        if (age >= life) s.lb = (s.lb || 0) + Math.ceil(age - life) + 10;
        s.e = null; s.x = 0; s.g = Math.floor(s.g / 2); s.s.道心 = Math.max(0, s.s.道心 - 2); s.slot = i;
        G = s;
        G.hp = Math.max(1, Math.floor(HP() * 0.3));
        try { localStorage.setItem("xxL", Math.max(0, lg() - 1)); } catch (e) {}
        if (!sv()) { alert("写入失败：" + svErr); G = null; return home(); }
        try { localStorage.removeItem("xxD" + i); } catch (e) {}
        cur = null; dg = null; tab = 0;
        L("【复生】你自鬼门关前挣回一口气，当前境界修为散尽，重新蓄积。", "r");
        ui();
      }]]),
      ["删除轮回存档", () => {
        if (confirm("删除后无法恢复，确定？")) {
          try { localStorage.removeItem("xxD" + i); } catch (e) {}
          home();
        }
      }],
      ["返回", home]
    ]);
  };

  /* ---------- 全局界面渲染辅助与主循环 ui() ---------- */
  W.bar = (v, m, c) => `<div class="bar"><i style="width:${Math.max(0, Math.min(100, (v / Math.max(1, m)) * 100))}%;background:${c}"></i></div>`;
  const IMP = /【|突破|首领|精英|晋升|习得|名宝|越阶|奇遇|秘境|渡劫|⚠/;
  W.setLogFilter = function (f) {
    if (!G) return;
    G.logFilter = f || "all";
    let lgEl = $("#lg");
    if (lgEl) {
      lgEl.innerHTML = logHTML();
      lgEl.scrollTop = lgEl.scrollHeight;
    }
  };
  function logCategory(t) {
    if (/遭遇|伤害|暴击|闪避|施展|击败|战败|蓄力|护盾|Boss|灵兽助战|斩敌|破招|涅槃|连携|超载|毒爆/.test(t)) return "combat";
    if (/主线|奇遇|情缘|温存|双修|道侣|传记|宗门|香火|故人|天下/.test(t)) return "story";
    return "sys";
  }
  W.logHTML = function () {
    let L_ = G.log, out = [], nw = Math.max(0, (G.lc || 0) - seenLc);
    let flt = (G && G.logFilter) || "all";
    let barHtml = `<div class="seg" style="position:sticky;top:-6px;background:var(--cd);padding:6px 10px;z-index:2;margin:-6px -10px 6px;border-bottom:1px solid var(--bd);font-size:11px">` +
      [["all", "全部"], ["combat", "战斗"], ["story", "剧情"], ["sys", "系统"]].map(([k, lb]) =>
        `<span class="${flt === k ? "on" : ""}" style="padding:2px 8px;min-height:28px" onclick="setLogFilter('${k}')">${lb}</span>`
      ).join("") + `</div>`;
    for (let i = 0; i < L_.length; i++) {
      let [t, c] = L_[i], n = 1;
      while (i + 1 < L_.length && L_[i + 1][0] === t) { n++; i++; }
      if (flt !== "all" && logCategory(t) !== flt) continue;
      out.push(`<p class="${c}${IMP.test(t) ? " imp" : ""}${i >= L_.length - nw ? " nw" : ""}">${t}${n > 1 ? ` <span class="x">×${n}</span>` : ""}</p>`);
    }
    return barHtml + (out.join("") || `<p class="mu">当前分类暂无日志记录。</p>`);
  };

  W.ui = function () {
    if (!G) return;
    G.tb = G.tb || 0; G.sn = G.sn || 0; G.ax = G.ax || 0; G.fx = G.fx || 0;
    G.tm = G.tm || {}; G.own = G.own || []; G.f = G.f || {}; G.npc = G.npc || {};
    G.zf = G.zf || {}; G.zd = G.zd || 0; G.sc = G.sc || 0; G.st = G.st || 0;
    if (G.f.sect && G.sr == null) G.sr = 1;
    v2init();
    if (typeof syncEconLedger === "function") syncEconLedger();
    if (G._svTimer) clearTimeout(G._svTimer);
    G._svTimer = setTimeout(() => { try { if (G) sv(); } catch (_) {} }, 500);

    document.body.className = "ig";
    $("#tb").style.display = "";
    PA = [];

    let e = G.e, p = "", a = [], ov = 1;
    let life = LIFE[RT()] + G.lb, age = Math.floor(18 + G.m / 12);

    $("#st").innerHTML = `<div class="sb" data-i="${act(() => openSub(1, tab))}">` +
      `<div class="sb-head"><b>${G.n}</b> <span class="ac">${rn()}</span> <span class="${life - age < 20 ? "r" : "mu"}">${age}/${life}岁</span><span class="sb-right"><span>灵石 ${fm(G.g)}</span><span class="sb-pill">属性 ›</span></span></div>` +
      `<div class="sb-bars sb-grid">` +
      `<div class="sb-cell"><span class="sb-lb"><b>气血</b>${fm(G.hp)}/${fm(HP())}</span>${bar(G.hp, HP(), "linear-gradient(90deg,#b5483a,#e0705c)")}</div>` +
      `<div class="sb-cell"><span class="sb-lb"><b>灵力</b>${fm(G.mp)}/${fm(MP())}</span>${bar(G.mp, MP(), "linear-gradient(90deg,#3a6cb5,#6ca0ee)")}</div>` +
      `<div class="sb-cell"><span class="sb-lb"><b>修为</b>${Math.floor((G.x / Math.max(1, NEED())) * 100)}%</span>${bar(G.x, NEED(), "linear-gradient(90deg,#c9a227,#f0d168)")}</div>` +
      `</div>` +
      `<small class="sb-stats">攻 ${fm(AT())} · 防 ${fm(DF())} · ${G.path || "散修"}` +
      `${G.lv % 4 === 3 && G.x >= NEED() ? " <b class='g sb-flash'>· " + (G.lv === 35 ? "可飞升" : "可突破") + "</b>" : ""}` +
      `${svErr ? "<br><b class='r'>⚠ 存档失败：" + svErr + "（请导出备份）</b>" : ""}</small></div>`;

    let fc = "", sc = "";
    if (e) {
      ov = 0;
      let bRes = battleUI();
      fc = bRes[0];
      a = bRes[1];
    } else if (cur) {
      let rawEv = String(cur.t || "");
      let mEv = rawEv.match(/^【([^】]+)】([\s\S]*)$/);
      let evBody = mEv ? `<div class="ev-hd">【${mEv[1]}】</div><div>${mEv[2].trim().replace(/^(?:<br\s*\/?>\s*)+/i, "")}</div>` : `<div class="ev-hd">【游历奇遇】</div><div>${rawEv}</div>`;
      p = `<div class="cd ev">${evBody}</div>`;
      a = cur.c.map(([t, f]) => [t, () => { cur = null; f(); ui(); }]);
    } else if (dg) {
      let r = dgUI(); p = r[0]; a = r[1];
    } else if (idt && idtUI()) {
      let r = idtUI(); p = r[0]; a = r[1];
    } else if (shop) {
      let r = shopUI(); p = r[0]; a = r[1];
    } else {
      let routes = {
        0: actionUI,
        1: charUI,
        2: invUI,
        3: wsUI,
        4: trainUI,
        5: worldUI,
        6: saveUI,
        7: sectUI,
        8: zUI,
        9: qUI,
        10: moreUI,
        11: travelUI,
        12: dfUI,
        13: romUI,
        14: towerUI,
        15: tianbangUI,
        16: actionLogUI,
        17: bioUI,
        18: intimacyUI,
        19: dgnUI
      };
      let fn = routes[tab] || actionUI;
      let r = fn();
      p = r[0];
      a = r[1];
    }

    $("#fc").innerHTML = fc;
    $("#sc").innerHTML = sc;
    let prevTab = W._lastUiTab;
    let viewKey = `${tab}|${e ? 1 : 0}|${cur ? 1 : 0}|${dg ? 1 : 0}|${idt ? 1 : 0}|${shop ? 1 : 0}`;
    let viewChanged = W._lastViewKey !== viewKey;
    if (prevTab != null && prevTab !== tab && G.resultCard) clearResult();
    /* 2.1：结果卡已展示过一次后，一旦切到别的视图（对话/商店/事件）即自动收起，不再跨页常驻 */
    if (G.resultCard && G.resultCard._shownKey && G.resultCard._shownKey !== viewKey) clearResult();
    if (G.resultCard) G.resultCard._shownKey = viewKey;
    /* 2.1：进入战斗自动切到「战斗」日志，脱战后恢复原筛选 */
    if (e && !W._wasInBattle) { W._preBattleFlt = G.logFilter || "all"; G.logFilter = "combat"; }
    else if (!e && W._wasInBattle) { G.logFilter = W._preBattleFlt || "all"; }
    W._wasInBattle = !!e;
    W._lastUiTab = tab;
    W._lastViewKey = viewKey;
    let resultHtml = "";
    if (G.resultCard) {
      let rc = G.resultCard;
      resultHtml = `<section class="result-card ${rc.kind === "bad" ? "bad" : ""}" role="status" aria-live="polite"><div class="result-title"><b>${rc.title}</b><button class="result-close" data-i="${act(() => { clearResult(); ui(); })}" aria-label="收起结果">收起</button></div><div class="result-text">${rc.text}</div>${rc.rewards.length ? `<ul class="reward-list">${rc.rewards.map(x => `<li>${x}</li>`).join("")}</ul>` : ""}</section>`;
    }
    let pnEl = $("#pn");
    pnEl.innerHTML = resultHtml + p;
    /* 切换页面或浮层时重置滚动位置；若回到「更多」则恢复原滚动位置 */
    if (viewChanged && pnEl) {
      pnEl.scrollTop = (tab === 10 && !dg && !cur && !idt && !shop && prevTab != null && prevTab !== 10) ? (W._moreScroll || 0) : 0;
    }
    document.body.className = e ? "ig in-battle" : (ov ? "ig ov" : "ig");
    let lgEl = $("#lg");
    if (lgEl) {
      lgEl.innerHTML = logHTML();
      lgEl.scrollTop = lgEl.scrollHeight;
    }
    let newLogCount = Math.max(0, (G.lc || 0) - seenLc);
    let mlEl = $("#ml");
    if (mlEl) {
      let last = G.log[G.log.length - 1];
      /* 2.1：行动主屏已有「近期动态」卡，不再重复显示底部迷你日志条 */
      let onHomeMain = tab === 0 && !e && !cur && !dg && !idt && !shop;
      if (last && tab !== 16 && !onHomeMain) {
        mlEl.style.display = "";
        mlEl.innerHTML = `<p class="${last[1] || ""}">${last[0]}</p><span class="ml-more">日志 ›</span>`;
        mlEl.setAttribute("data-i", act(() => openSub(16, tab)));
      } else {
        mlEl.innerHTML = "";
        mlEl.removeAttribute("data-i");
      }
    }
    /* 非战斗态产生新日志时弹出轻量非阻塞浮窗；离线归来/出关汇总首帧展示时免叠浮窗 */
    let suppressAwayToast = !!(G.awayCard && !G.awayCard._toastSuppressed);
    if (G.awayCard) G.awayCard._toastSuppressed = 1;
    if (ov && newLogCount > 0 && G.log.length && tab !== 16 && !G.resultCard && !suppressAwayToast) {
      let fresh = G.log.slice(-Math.min(2, newLogCount));
      let lastCls = fresh[fresh.length - 1][1] || "";
      showToast(fresh.map((x) => x[0]).join("<br>"), lastCls);
    }
    seenLc = G.lc || 0;
    AB(a);

    // 同步底栏高亮（5标签：行动0、背包2、地图11、任务9、更多10）
    document.querySelectorAll("#tb button").forEach((b) => {
      let bt = +b.dataset.t;
      b.className = bt === tab || (bt === 10 && [1, 3, 4, 5, 6, 7, 8, 12, 13, 14, 15, 16, 17, 18].includes(tab)) ? "on" : "";
    });
  };

  /* ---------- 启动初始化（全局 [data-i] 点击代理由 event-system.js 统一注册） ---------- */

  W.addEventListener("load", function () {
    // 恢复玩家上次保存的显示主题与字号设置
    try {
      applyTheme();
      let savedFs = localStorage.getItem("xxFs");
      if (savedFs) document.body.style.fontSize = savedFs + "px";
    } catch (_) {}
    // 初始化任务与情缘模块
    if (W.QuestModule && typeof W.QuestModule.init === "function") {
      try { W.QuestModule.init(QAPI); } catch (e) { console.error("QuestModule init:", e); }
    }
    if (W.RomanceModule && typeof W.RomanceModule.init === "function") {
      try { W.RomanceModule.init(QAPI); } catch (e) { console.error("RomanceModule init:", e); }
    }

    // 渲染精简 5 标签底栏导航（行动 / 背包 / 地图 / 任务 / 更多）
    let tb = $("#tb");
    if (tb && !tb.children.length) {
      [["行动", 0, "🧘"], ["背包", 2, "🎒"], ["地图", 11, "🗺️"], ["任务", 9, "📜"], ["更多", 10, "☰"]].forEach(([t, i, ico]) => {
        let b = document.createElement("button");
        b.innerHTML = `<i class="tb-ico">${ico}</i><span>${t}</span>`;
        b.dataset.t = i;
        b.onclick = () => { W._retTab = 0; tab = i; shop = 0; dg = null; tre = 0; idt = null; ui(); };
        tb.append(b);
      });
    }

    home();

    // 切后台 / 锁屏 / 关闭前立即保存进度
    const flushSave = () => { try { if (G) sv(); } catch (_) {} };
    W.addEventListener("pagehide", flushSave);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushSave(); });

    // 接管安卓返回键：逐层关闭浮层或退回行动页，防止直接退出游戏
    try {
      history.pushState({ jt: 1 }, "");
      W.addEventListener("popstate", () => {
        if (!G) return;
        history.pushState({ jt: 1 }, "");
        if (G.e) return; // 战斗中不退出
        if (cur) { cur = null; return ui(); }
        if (dg) { dg = null; return ui(); }
        if (shop) { shop = 0; return ui(); }
        if (idt) { idt = null; return ui(); }
        if (tab !== 0) { return goBack(); }
      });
    } catch (_) {}
  });
})(window);
