/* ==== js/ui/character.js ==== */
/**
 * @file character.js
 * @description 角色面板、修炼演武、天下大势、任务系统与红颜情缘界面
 */
(function (W) {
  "use strict";

  /* ---------- 角色面板 (tab == 1) ---------- */
  W.charUI = function () {
    let life = LIFE[RT()] + G.lb, age = Math.floor(18 + G.m / 12);
    let po = pathObj();
    let eqStr = ["w", "a", "b"].map((s) => {
      let g = G.eq[s];
      let lb = s === "w" ? "武器" : s === "a" ? "防具" : "法宝";
      return `${lb}：${g ? `<b class="q${g.q}">${g.n}</b>（威力${fm(g.v)}${g.e ? " +" + g.e : ""}${g.natal ? " · 本命" : ""}）` : "空"}`;
    }).join("<br>");

    let pathBlock = po
      ? `<div class="cd"><b>流派 · ${G.path}</b> <small class="tg">${po.res}上限 ${po.maxRes}</small><br><small>${po.d}</small><br><small>流派进阶：${po.unlocks.map(([rl, sn]) => `${R[rl]}【${sn}】${G.tc.includes(sn) ? "✓" : ""}`).join(" · ")}</small></div>`
      : "";

    let cbs = typeof activeTechCombos === "function" ? activeTechCombos() : [];
    let sets = typeof activeGearSets === "function" ? activeGearSets() : {};
    let comboBlock = `<div class="cd"><b>功法羁绊与套装构筑</b><br>` +
      `<small>已激活羁绊：${cbs.length ? cbs.map((cb) => `<b class="g">${cb.n}</b>（${cb.desc}）`).join("；") : "暂无（搭配特定功法可激活）"}</small><br>` +
      `<small>已激活套装：${Object.keys(sets).length ? Object.entries(sets).map(([sn, st]) => `<b class="ac">${st.info.n}</b>(${st.count}件)：${st.info.d2}${st.b3 ? "；" + st.info.d3 : ""}`).join("；") : "暂无（穿戴同套装宝/仙器2~3件生效）"}</small></div>`;

    let dxTotal = (G.s.道心 || 0) + Math.floor(typeof passiveTechBon === "function" ? passiveTechBon("dx") : 0);
    if (typeof checkTitlesAndAwaken === "function") checkTitlesAndAwaken();
    let unlockedT = Array.isArray(G.titles) ? G.titles : [];
    let awkCands = typeof canAwakenConsList === "function" ? canAwakenConsList() : [];
    let titleBlock = `<div class="cd"><b>实战称号与道体风姿</b>` +
      `${G.look ? `<br><small class="mu">风姿：${G.look}</small>` : ""}` +
      `<br><small>当前佩戴：${G.curTitle && TITLES[G.curTitle] ? `<b class="ac">【${G.curTitle}】</b>（${TITLES[G.curTitle].d}）` : "暂无称号"}</small>` +
      `${unlockedT.length ? `<div class="seg" style="margin-top:4px">${unlockedT.map((tn) => `<span class="${G.curTitle === tn ? "on" : ""}" data-i="${act(() => { G.curTitle = tn; G.hp = Math.min(HP(), G.hp); L(`已改佩称号【${tn}】：${TITLES[tn].d}`, "g"); ui(); })}">${tn}</span>`).join("")}</div>` : `<br><small class="mu">尚未解锁称号（剑首/丹宗/器宗/万妖之友/魔渊杀神/九劫真君）</small>`}` +
      `</div>`;

    let rootTip = typeof ROOT_BON !== "undefined" && ROOT_BON[G.r] ? ` · <span class="g">${ROOT_BON[G.r].d}</span>` : "";
    let p = `<div class="cd"><b>${G.n}</b>${G.curTitle ? ` <span class="tg">${G.curTitle}</span>` : ""}　${rn()} · ${age}/${life}岁<br>` +
      `<small>灵根：${G.r}（×${ROOTS[G.r]}）${rootTip}<br>体质：${G.con || "凡胎"} · 出身：${G.o}</small><br>` +
      `<small>悟性 ${G.s.悟性} · 根骨 ${G.s.根骨} · 机缘 ${G.s.机缘} · 道心 ${dxTotal} · 魅力 ${G.s.魅力 || 5}</small><br>` +
      `<small>气血 ${fm(HP())} · 灵力 ${fm(MP())} · 攻击 ${fm(AT())} · 防御 ${fm(DF())} · 斩敌 ${G.k || 0}</small></div>` +
      titleBlock +
      pathBlock +
      comboBlock +
      `<div class="cd"><b>修真技艺</b><br>` +
      `<small>体魄Lv${SL(G.tb)} · 神识Lv${SL(G.sn)} · 炼丹Lv${SL(G.ax)} · 锻造Lv${SL(G.fx)} · 阵道Lv${ZD()}</small><br>` +
      `<small>师门：${G.ms != null && MS[G.ms] ? MS[G.ms].n + "（好感" + (G.af || 0) + "）" : "无"} · 宗门：${G.f.sect ? curSectObj().n + "（" + SR[G.sr || 0].n + "）" : "散修"}</small><br>` +
      `<small>道侣：${G.f.dao || "无"} · 灵宠：${G.f.pet || "无"}${G.companion && (NPC[G.companion] || EXTRA_FEMALES[G.companion]) ? " · 随行：" + ((NPC[G.companion] || EXTRA_FEMALES[G.companion]).n) : ""}</small></div>` +
      `<div class="cd"><b>当前装备</b><br><small>${eqStr}</small></div>` +
      `<div class="cd"><b>江湖声望</b><br><small>正道 ${G.rp.正道 || 0} · 魔道 ${G.rp.魔道 || 0} · 妖族 ${G.rp.妖族 || 0} · 佛门 ${G.rp.佛门 || 0}</small></div>`;

    let btns = [
      ["修仙传记", () => openSub(17, 1)],
      ["修炼演武", () => openSub(4, 1)]
    ];
    if (awkCands.length) {
      btns.unshift(["★ 觉醒【" + awkCands[0] + "】", () => { tryAwakenConstitution(awkCands[0]); ui(); }]);
    }
    btns.push(["返回", () => goBack()]);
    return [p, btns];
  };

  /* ---------- 修炼演武 (tab == 4) ---------- */
  W.trainUI = function () {
    let m = LC().arena ? "（演武场加成×1.5）" : "";
    let dxTotal = (G.s.道心 || 0) + Math.floor(typeof passiveTechBon === "function" ? passiveTechBon("dx") : 0);
    let hiddenHint = typeof HIDDEN_ULTIMATES !== "undefined"
      ? HIDDEN_ULTIMATES.filter((u) => !G.tc.includes(u.id)).map((u) => `《${u.id}》需 ${u.altReq.map((x) => "《" + x + "》").join("+")}`).join("；")
      : "";
    let p = `<div class="cd"><b>修炼与演武</b>${m}<br><small>体魄Lv${SL(G.tb)}（加气血） · 神识Lv${SL(G.sn)}（加灵力与法伤） · 悟性 ${G.s.悟性} · 道心 ${dxTotal}<br>功法按<b>心法 / 功法 / 秘术 / 神通</b>四阶区分；熟练度达 Lv5 时可突破【破军】或【灵动】分支！${hiddenHint ? "<br>未领悟隐藏神通：" + hiddenHint : ""}</small></div>` +
      `<div class="cd"><b>已习功法与突破分支</b><br>` +
      G.tc.map((t) => {
        let sk = T[t] || {}, lv = ML(t), br = G.tbk && G.tbk[t];
        let curTm = Math.floor((G.tm && G.tm[t]) || 0);
        let nextNeed = lv >= 9 ? 405 : (lv + 1) * (lv + 1) * 5;
        let btPct = Math.min(100, Math.floor((curTm / 125) * 100));
        let tierNm = typeof skillTierName === "function" ? skillTierName(t) : (sk.cat || "功法");
        let catTag = `[${tierNm}${sk.hidden ? "·隐藏" : ""}]`;
        let brTag = br ? ` <span class="tg">${TECH_BRANCHES[br].n}</span>` : (lv >= 5 ? ` <span class="tg" style="background:var(--ac);color:#fff">可突破</span>` : "");
        let desc = sk.cat === "心法"
          ? (sk.d || "常驻被动心法")
          : ((sk.elem && sk.elem !== "无" ? sk.elem + "行 · " : "") + "耗灵" + (typeof skillCost === "function" ? skillCost(t) : (sk.c || 0)) + (sk.cd ? " · CD" + (typeof skillCd === "function" ? skillCd(t) : sk.cd) : ""));
        let progTip = br
          ? `熟练 ${curTm}（已突破·满阶Lv9）`
          : lv >= 5
            ? `熟练 ${curTm}/125 · 已达Lv5，点此择分支突破！`
            : `熟练 ${curTm}/${nextNeed} · 距Lv5突破还差 ${Math.max(0, 125 - curTm)} 点（每次+${LC().arena ? "4.5" : "3"}·耗1月）`;
        return `<div class="row" style="display:block;padding:8px 10px;margin-bottom:6px" data-i="${act(() => {
          if (lv >= 5 && !br && typeof TECH_BRANCHES !== "undefined") {
            dg = nd(`<b>功法突破 · 《${t}》</b><br><small>熟练度已达 Lv${lv}，可择一门突破方向永久强化：</small>`, null, [
              [`选择「${TECH_BRANCHES.a.n}」：${TECH_BRANCHES.a.d}`, () => { G.tbk[t] = "a"; L(`【功法突破】《${t}》突破为「破军」分支！`, "g"); return 0; }],
              [`选择「${TECH_BRANCHES.b.n}」：${TECH_BRANCHES.b.d}`, () => { G.tbk[t] = "b"; L(`【功法突破】《${t}》突破为「灵动」分支！`, "g"); return 0; }],
              ["继续演练", () => { prac(t); return 0; }],
              ["返回", () => 0]
            ]);
            ui();
          } else {
            prac(t);
          }
        })}"><div class="rh"><b>${catTag}《${t}》 Lv${lv}</b>${brTag}<i>${lv >= 5 && !br ? "突破 ›" : "演练 ›"}</i></div>` +
          `<div style="font-size:12px;color:var(--mu);margin-top:2px">${desc}</div>` +
          `<div class="bar" style="height:4px;margin-top:4px"><i style="width:${br ? 100 : btPct}%;background:${br || lv >= 5 ? "#5a8f5e" : "#c9a227"}"></i></div>` +
          `<div style="font-size:11px;color:var(--mu);margin-top:2px">${progTip}</div></div>`;
      }).join("") +
      `</div>`;
    let tbCost = Math.floor(24 * (1 + SL(G.tb))), wxCost = Math.floor(30 * (1 + G.lv / 2));
    let a = [
      ["药浴淬体", () => train("tb"), G.g < tbCost, { sub: `${fm(tbCost)}灵石 · 2月 · 气血↑` }],
      ["存想观神", () => train("sn"), false, { sub: "免费 · 2月 · 灵力法伤↑" }],
      ["参悟道经", () => train("wx"), G.g < wxCost, { sub: `${fm(wxCost)}灵石 · 2月 · 悟性↑` }],
      ["静坐养心", () => train("dx"), false, { sub: "免费 · 2月 · 道心↑" }],
      ["返回", () => goBack()]
    ];
    return [p, a];
  };

  /* ---------- 天下大势与动态人物生态 (tab == 5) ---------- */
  let worldNpcFilter = "all";
  W.worldUI = function () {
    if (typeof ensureNpcSim === "function") ensureNpcSim();
    let rum = (window.FLAVOR && window.FLAVOR.rumors) || [];
    let dead = Object.keys(NPC).filter((k) => NDEAD(k)).map((k) => NPC[k].n);
    let weList = Array.isArray(G.worldEvents) ? G.worldEvents : [];
    let wHist = Array.isArray(G.worldHist) ? G.worldHist.slice().reverse().slice(0, 6) : [];

    let p = `<div class="cd"><b>九州大势</b> · ${YR()}年${G.m % 12 + 1}月（${SEAN[G.m % 12]}）<br>` +
      `<small>天榜领衔：${G.tbr && G.tbr[RT()] && G.tbr[RT()][0] ? G.tbr[RT()][0].name : "暂缺"} ｜ 已故故人：${dead.length ? dead.join("、") : "暂无"}</small></div>`;

    p += `<div class="sub">当前天下风云（三阶段演进 · 点击所在地可直奔前往）</div>`;
    if (weList.length) {
      p += weList.map((evObj) => {
        let stStr = evObj.stage === 1 ? "起·异象" : evObj.stage === 2 ? "承·爆发" : "结·余波";
        let canGo = evObj.loc !== G.loc;
        return `<div class="row${evObj.stage === 2 ? " sel" : ""}" ${canGo ? `data-i="${act(() => go(evObj.loc))}"` : ""}>` +
          `<b>【${stStr}】${evObj.loc} · ${evObj.n}</b>` +
          `<small>${evObj.desc}（余${evObj.left}月）</small>` +
          `<i>${canGo ? "前往 ›" : "此地"}</i></div>`;
      }).join("");
    } else {
      p += `<div class="cd"><small>当前四海风平浪静，尚未聚起大势。</small></div>`;
    }

    let npcKeys = Object.keys(NPC);
    let curZone = LC().z;
    let filtered = npcKeys.filter((id) => {
      let s = G.npcSim && G.npcSim[id];
      if (!s) return false;
      if (worldNpcFilter === "local") return L_[npcLoc(id)] && L_[npcLoc(id)].z === curZone;
      if (worldNpcFilter === "move") return s.curLoc !== s.homeLoc || s.st === "游历";
      if (worldNpcFilter === "hurt") return s.st === "受伤" || s.st === "已故";
      return true;
    });
    if (worldNpcFilter === "all" && npcKeys.length > 20) filtered = filtered.slice(0, 20);

    p += `<div class="sub">九州人物动向（共 ${npcKeys.length} 位重要人物）</div>` +
      `<div class="seg"><span class="${worldNpcFilter === "local" ? "on" : ""}" data-i="${act(() => { worldNpcFilter = "local"; ui(); })}">本大区(${Z[curZone][0]})</span><span class="${worldNpcFilter === "move" ? "on" : ""}" data-i="${act(() => { worldNpcFilter = "move"; ui(); })}">外出游历</span><span class="${worldNpcFilter === "hurt" ? "on" : ""}" data-i="${act(() => { worldNpcFilter = "hurt"; ui(); })}">负伤/故去</span><span class="${worldNpcFilter === "all" ? "on" : ""}" data-i="${act(() => { worldNpcFilter = "all"; ui(); })}">全部(前20)</span></div>` +
      (filtered.map((id) => {
        let N = NPC[id], s = G.npcSim[id];
        let rTxt = R[Math.min(8, s.lv >> 2)] + S[s.lv % 4];
        let lastH = s.hist && s.hist.length ? `${s.hist[s.hist.length - 1].y}年：${s.hist[s.hist.length - 1].t}` : "静心潜修";
        return `<div class="row"><b>${N.n} <small class="tg">${rTxt}</small></b><small>所在：${npcLoc(id)} · 性格${N.tag || s.trait} · 目标${s.goal} · ${s.st}<br>${lastH}</small><i>${Math.min(100, s.exp || 0)}%</i></div>`;
      }).join("") || `<div class="row"><small>当前筛选下暂无人物。</small></div>`);

    if (wHist.length) {
      p += `<div class="sub">九州编年史</div><div class="cd"><small>${wHist.map((h) => `• ${h.summary}`).join("<br>")}</small></div>`;
    } else if (rum.length) {
      p += `<div class="cd"><b>江湖近闻</b><br><small>${[pick(rum), pick(rum)].join("<br>• ")}</small></div>`;
    }
    return [p, [["九重天榜", () => openSub(15, 5)], ["返回", () => goBack()]]];
  };

  /* ---------- 更多面板 (tab == 10 · 手机端三组宫格导航) ---------- */
  W.moreUI = function () {
    let ec = G.econ || { in: 0, out: 0, by: {} };
    let dgnYr = G.dgnDone && G.dgnDone[G.loc] === YR();
    let bossYr = G.bc && G.bc[G.loc] === YR();
    let curFs = (function () { try { return localStorage.getItem("xxFs") || "14"; } catch (_) { return "14"; } })();
    let themeLb = typeof getThemeLabel === "function" ? getThemeLabel() : "跟随系统";

    let p = `<div class="cd" style="padding:7px 10px"><b>游历总览</b> <small class="tg">${G.loc}</small><br>` +
      `<small>修为 ${rn()} · 灵石 ${fm(G.g)}</small><br>` +
      `<small class="ac">📅 今年日程：秘境(${dgnYr ? "✓" : "未探"}) · 首领(${bossYr ? "✓" : "未伏"}) · 妖塔(${G.tw || 0}/100)</small></div>`;

    const renderGroup = (title, tiles) =>
      `<div class="more-sec"><div class="more-sec-hd">${title}</div><div class="more-grid">` +
      tiles.map(([ico, t, sub, fn]) =>
        `<div class="more-tile" data-i="${act(fn)}"><div class="more-ico">${ico}</div><div class="more-tit">${t}</div><div class="more-sub">${sub}</div></div>`
      ).join("") + `</div></div>`;

    p += renderGroup("✨ 修真养成", [
      ["🧘", "人物属性", `${G.path || "散修"}·羁绊`, () => openSub(1, 10)],
      ["⚔️", "修炼演武", "淬体·功法突破", () => openSub(4, 10)],
      ["⚗️", "炼丹工坊", `丹Lv${SL(G.ax)} 器Lv${SL(G.fx)}`, () => openSub(3, 10)],
      ["☯️", "阵法之道", `阵道Lv${ZD()}`, () => openSub(8, 10)],
      ["🏔️", "洞府灵兽", G.df ? `${G.df.loc} Lv${G.df.lv}` : "未开辟", () => openSub(12, 10)],
      ["📖", "修仙传记", `已录 ${G.bio ? G.bio.length : 0} 条`, () => openSub(17, 10)]
    ]);

    p += renderGroup("💞 红尘情缘", [
      ["🌸", "红颜情缘", G.f.dao ? "道侣同修" : "仙子·同行", () => openSub(13, 10)],
      ["🍶", "闲情雅趣", W.JT21 ? JT21.leisureSummary() : "红尘小聚", () => { if (W.JT21) JT21.openLeisureHub(); }],
      ["☯️", "合欢秘卷", W.JT22 && JT22.hehuan ? JT22.hehuan.summary() : "阴阳双修", () => { if (W.JT22 && JT22.hehuan) JT22.hehuan.openHub(); }],
      ["💌", "红尘回忆", W.JT21 ? JT21.memoSummary() : "尚无回忆", () => { if (W.JT21) JT21.openMemo(); }],
      ["🌹", "艳遇奇缘", W.JT22 && JT22.yanyu ? `${JT22.yanyu.label()} · 已历${JT22.yanyu.kinds()}/${JT22.yanyu.total}` : "关", () => { if (W.JT22 && JT22.yanyu) { let lb = JT22.yanyu.cycle(); L(`艳遇奇缘出现频率：${lb}。`, "g"); } ui(); }],
      ["🌶️", "情趣尺度", W.JT21 ? JT21.eroLabel() : "浓情", () => { if (W.JT21) { let lb = JT21.cycleEro(); L(`已将情趣描写尺度调整为：${lb}。`, "g"); } ui(); }]
    ]);

    p += renderGroup("🌏 江湖历练", [
      ["🏛️", "宗门大殿", G.f.sect ? G.sectName : "散修未入宗", () => openSub(7, 10)],
      ["🗼", "镇妖塔", `第 ${G.tw || 0}/100 层`, () => openSub(14, 10)],
      ["🏆", "九重天榜", "天骄排名赐赏", () => openSub(15, 10)],
      ["📜", "天下大势", "九州传闻动向", () => openSub(5, 10)],
      ["⏩", "连续历练", W.JT21 ? JT21.autoAdvLabel() : "关", () => { if (W.JT21) { let lb = JT21.cycleAutoAdv(); L(`连续历练设置：${lb}。`, "g"); } ui(); }],
      ["💰", "灵石账本", `收${fm(ec.in)} 支${fm(ec.out)}`, () => {
        let rows = Object.entries(ec.by || {}).sort((x, y) => y[1] - x[1]).map(([k, v]) => `<b>${k}</b>：${fm(v)}灵石`).join("<br>") || "暂无收支流水。";
        dg = nd(`<b>修仙账本 · 收支总览</b><br><small>总收入：<b class="g">+${fm(ec.in)}</b> ｜ 总支出：<b class="r">-${fm(ec.out)}</b></small><div style="margin-top:6px"><small>${rows}</small></div>`);
        ui();
      }]
    ]);

    p += renderGroup("⚙️ 记事与系统", [
      ["💬", "行动日志", `共 ${G.log ? G.log.length : 0} 条`, () => openSub(16, 10)],
      ["💾", "存档管理", `槽位 ${G.slot || 1}·导出`, () => openSub(6, 10)],
      ["🏅", "成就录", W.JT22 && JT22.ach ? JT22.ach.summary() : "里程碑", () => { if (W.JT22 && JT22.ach) JT22.ach.open(); }],
      ["🌗", "显示主题", themeLb, () => {
        if (typeof cycleTheme === "function") {
          let nextLb = cycleTheme();
          L(`已切换显示主题为：${nextLb}。`, "g");
        }
        ui();
      }],
      ["🔤", "字体大小", `${curFs}px`, () => {
        let nextFs = curFs === "14" ? "16" : curFs === "16" ? "18" : "14";
        try { localStorage.setItem("xxFs", nextFs); } catch (_) {}
        document.body.style.fontSize = nextFs + "px";
        L(`已切换界面字号为 ${nextFs}px。`, "g");
        ui();
      }],
      ["🚪", "返回标题", "存档并换档", () => { try { sv(); } catch (_) {} home(); }]
    ]);

    return [p, [["返回行动", () => { tab = 0; ui(); }]]];
  };

  /* ---------- 九卷主线剧情系统 (Vol 1 ~ Vol 9) ---------- */
  W.STORY_VOLUMES = [
    { vol: 1, title: "青云初入", reqLv: 0, boss: "荒野劫修首领", bossLv: 0, novice: 1, desc: "边城风起，一纸残图引出你的修仙因果。一名受伤散修倒在荒野古道旁，怀中紧攥青云玉佩。", opts: [
      { k: "hero", label: "舍身护持散修，追击劫匪", rep: ["正道", 8], tip: "立志行正道（正道+8，开启第6卷正道襄助伏笔）" },
      { k: "solo", label: "先夺残图自保，暗中查明真相", rep: ["魔道", 5], tip: "独行谋定（悟性+1，魔道+5）", st: ["悟性", 1] }
    ] },
    { vol: 2, title: "九州争锋", reqLv: 4, boss: "霸刀门少主", bossLv: 6, desc: "天骄并起，各大势力争夺九州灵矿商路。你受邀介入青云与四海帮之争。", opts: [
      { k: "order", label: "主持公道，立下九州商路公约", rep: ["正道", 10], tip: "声望大噪（正道+10）" },
      { k: "free", label: "各凭本事，在乱局中截取秘宝", rep: ["妖族", 6], tip: "快意恩仇（机缘+1，灵石+200）", gold: 200, st: ["机缘", 1] }
    ] },
    { vol: 3, title: "魔渊异动", reqLv: 8, boss: "血煞破阵魔将", bossLv: 10, desc: "血煞魔渊裂隙渗出黑雾，一缕太古魔元正试图侵蚀附近灵脉。", opts: [
      { k: "purge", label: "以灵火镇压魔渊裂隙，斩魔立威", rep: ["正道", 12], tip: "正道敬仰（第6卷将得正道援军相助）" },
      { k: "absorb", label: "暗中炼化一丝太古魔元淬炼己身", rep: ["魔道", 14], tip: "力量暴涨（修为+15%，第6卷将引动古魔注目）", expPct: 0.15 }
    ] },
    { vol: 4, title: "妖皇之约", reqLv: 12, boss: "傲世妖王虚影", bossLv: 14, desc: "白泽妖皇遣使传信，邀请人间强者共议十万大山万年古约。", opts: [
      { k: "ally", label: "以礼相待，缔结人妖互市盟约", rep: ["妖族", 15], tip: "妖族亲善（正道+6，妖族+15）" },
      { k: "crush", label: "拔剑示威，以绝强实力震慑妖族", rep: ["正道", 8], tip: "剑名震天下（道心+2）", st: ["道心", 2] }
    ] },
    { vol: 5, title: "太古遗迹", reqLv: 16, boss: "太古守陵石尊", bossLv: 18, desc: "尘封万载的上古遗迹于荒漠显化，机关重重，暗藏神魔纪元秘辛。", opts: [
      { k: "share", label: "破阵开启禁制，将外围古法公之于众", rep: ["正道", 15], tip: "广结善缘（悟性+1，正道+15）", st: ["悟性", 1] },
      { k: "keep", label: "独入核心密室，封存太古帝经", rep: ["魔道", 10], tip: "独享传承（修为+20%，灵石+800）", gold: 800, expPct: 0.2 }
    ] },
    { vol: 6, title: "神魔旧战", reqLv: 20, boss: "复苏魔神投影", bossLv: 22, desc: "神魔战场裂缝骤然撕开，古魔神投影重现人间！", opts: [
      { k: "front", label: "正面迎击魔神投影，守卫九州苍生", rep: ["正道", 20], tip: "天地共赞（道心+2，正道+20）", st: ["道心", 2] },
      { k: "seize", label: "趁神魔余威混乱，截夺混沌本源", rep: ["魔道", 18], tip: "逆天掠夺（修为+25%）", expPct: 0.25 }
    ] },
    { vol: 7, title: "天道裂痕", reqLv: 24, boss: "域外天魔化身", bossLv: 26, desc: "渡劫将近，天道秩序出现裂痕，因果纠缠如潮水扑面而来。", opts: [
      { k: "mend", label: "以大阵之力缝补天道裂痕", rep: ["佛门", 15], tip: "功德无量（阵道+20，道心+2）", st: ["道心", 2] },
      { k: "break", label: "借裂痕破而后立，重塑自身道基", rep: ["魔道", 15], tip: "破立极境（根骨+2）", st: ["根骨", 2] }
    ] },
    { vol: 8, title: "昆仑天墟", reqLv: 28, boss: "天墟守门神将", bossLv: 31, desc: "踏入昆仑天墟深处，封绝万载的飞升天门已在眼前，唯余最后守门神将拦路！", opts: [
      { k: "asc", label: "全力一战，开启尘封飞升之路", rep: ["正道", 20], tip: "击破天门守将后可随时冲击大乘飞升仙界" }
    ] },
    { vol: 9, title: "飞升之后", reqLv: 36, needAsc: 1, boss: "上界巡天金仙影", bossLv: 38, desc: "既已飞升南天仙门，上界仙域广袤无垠，你的下界万千抉择将汇聚成最终道果！", opts: [
      { k: "emperor", label: "重立天道秩序，成就一方仙界道统", rep: ["正道", 30], tip: "汇聚往昔守序善果，问鼎仙域" },
      { k: "free_dao", label: "不恋权位，携红颜挚友逍遥诸天万界", rep: ["佛门", 30], tip: "游戏万界，自在长生" },
      { k: "transcend", reqLore: 1, label: "融汇上古传承，超脱天道独创永恒道界", rep: ["正道", 20], tip: "需上古传承/混沌道体，成就至高第四结局" }
    ] }
  ];

  W.ensureMainStory = function () {
    if (!G) return { vol: 1, done: {}, choices: {}, ended: null };
    if (!G.mainStory || typeof G.mainStory !== "object") {
      G.mainStory = { vol: 1, done: {}, choices: {}, ended: null };
    }
    G.mainStory.done = G.mainStory.done || {};
    G.mainStory.choices = G.mainStory.choices || {};
    return G.mainStory;
  };

  W.onStoryBossWin = function (vol) {
    let ms = ensureMainStory(), vObj = STORY_VOLUMES.find((v) => v.vol === vol);
    if (!vObj || ms.done[vol]) { ui(); return; }
    ms.done[vol] = 1;
    let rwG = Math.floor(150 * 1.6 ** Math.min(8, vol - 1));
    let rwExp = Math.floor(NEED() * 0.25);
    G.g += rwG;
    if (typeof recordEcon === "function") recordEcon("in", "主线剧情嘉奖", rwG);
    gx(rwExp);
    addBio(`主线第${vol}卷`, `平定「${vObj.title}」风波，道行大进。`);
    L(`【九卷主线·第${vol}卷完结】成功通关「${vObj.title}」，得灵石${fm(rwG)}、修为${fm(rwExp)}！`, "g");
    if (vol < 9) {
      ms.vol = vol + 1;
    } else {
      let c3 = ms.choices[3], c6 = ms.choices[6], c9 = ms.choices[9];
      let hasLore = !!(G.ancientLore || G.con === "混沌道体");
      let ending = (c9 === "transcend" && hasLore) ? "【超脱万古·创世道尊】" : (c3 === "absorb" && c6 === "seize") ? "【逆天魔主·重开纪元】" : c9 === "free_dao" ? "【逍遥道祖·游戏万界】" : "【九天仙帝·执掌秩序】";
      ms.ended = ending;
      G.s.道心 += 5;
      addBio("九卷终局", `诸般因果收束，达成结局${ending}！`);
      dg = nd(`<b>★ 九卷主线终局 · ${ending}</b><br>回首自青云镇初入仙途，历尽魔渊血战、妖皇古约、昆仑破关直至飞升上界。往昔抉择汇聚于此，你终于在仙界铸就无上传说！<br><small class="g">全剧终局达成，仍可在混沌仙台继续修行至金仙圆满，或步入轮回开启新世传奇。</small>`);
    }
    ui();
  };

  /* 魔道救人奇遇分支事件 */
  W.triggerDemonBranchEvent = function () {
    if (!G || G.demonBranch) return;
    dg = nd(`<b>【因果支线·血染林间】</b><br>你在山林小径遇见一位身受重伤、正被正道巡逻队追杀的黑袍魔修。他怀抱一只古朴黑匣，咬牙朝你望来：“道友……救我一命，魔渊秘藏与暗线必有所报！”`, null, [
      ["出手救下魔修，护送其遁入暗道（开启魔道独立长支线）", () => {
        G.demonBranch = "saved";
        G.rp.魔道 = (G.rp.魔道 || 0) + 18;
        G.g += 300;
        if (typeof recordEcon === "function") recordEcon("in", "魔道谢礼", 300);
        if (!G.tc.includes("血遁术")) G.tc.push("血遁术");
        L("【因果抉择】你救下重伤魔修并开启魔道暗线！获灵石300、《血遁术》秘法，此后主线逢劫将获魔渊暗部助阵！", "g");
        addBio("救魔开启暗线", "救下被追杀的重伤魔修，在九州留下魔道伏笔。");
        return 0;
      }],
      ["替天行道斩杀此獠（正道赏金）", () => {
        G.demonBranch = "slain";
        G.rp.正道 = (G.rp.正道 || 0) + 15;
        G.g += 450;
        if (typeof recordEcon === "function") recordEcon("in", "正道悬赏", 450);
        L("【正道伏魔】你协助巡逻队伏诛该魔修，获正道声望+15、赏金灵石450！", "g");
        addBio("林间伏魔", "斩杀逃窜魔修，正道声名远扬。");
        return 0;
      }],
      ["暂不插手", () => 0]
    ]);
    ui();
  };

  W.advanceStory = function () {
    let ms = ensureMainStory();
    if (ms.ended) return dg = nd(`<b>九卷主线已圆满完结</b><br>你已达成终局：${ms.ended}。当前仍可在仙界自由探索、修炼至金仙或开启新一世轮回。`), ui();
    let v = ms.vol || 1, vObj = STORY_VOLUMES.find((x) => x.vol === v);
    if (!vObj) return;
    if (vObj.needAsc && !G.ascended) {
      dg = nd(`<b>第${v}卷 · ${vObj.title}</b><br>此卷需先在【昆仑天墟】渡过九九飞升雷劫，白日飞升踏入仙界后方可开启！`);
      return ui();
    }
    if (G.lv < vObj.reqLv) {
      dg = nd(`<b>第${v}卷 · ${vObj.title}</b><br>建议修为达到 <b>${R[Math.min(11, vObj.reqLv >> 2)] + S[vObj.reqLv % 4]}</b> 再启程（当前：${rn()}）。<br><small>期间可自由完成各城池支线任务或闭关修炼，主线绝不锁死。</small>`);
      return ui();
    }

    let extraHint = "";
    if (v === 6) {
      if (ms.choices[3] === "purge") extraHint += "<br><small class='g'>【前尘因果】因第3卷你曾斩魔立威，此战获正道长老以剑阵相助，魔神投影气血削减两成！</small>";
      else if (ms.choices[3] === "absorb") extraHint += "<br><small class='r'>【前尘因果】第3卷你曾吸纳太古魔元，魔神投影感召同源气息，对你更为忌惮狠辣！</small>";
    }
    if (Array.isArray(G.killedNpcs) && G.killedNpcs.length) {
      extraHint += `<br><small class="r">【生死因果】因你曾亲手格杀重要修士（${G.killedNpcs.join("、")}），沿途各方噤若寒蝉，敌首战意受挫，战力削减12%！</small>`;
    }
    if (G.demonBranch === "saved") {
      extraHint += `<br><small class="ac">【魔渊暗线】昔日被你救下的魔修率暗部潜至阵外接应，助你破除敌方一成护体煞气！</small>`;
    }

    let hasLore = !!(G.ancientLore || G.con === "混沌道体");
    let validOpts = vObj.opts.filter((op) => !op.reqLore || hasLore);
    /* 计算敌首境界参考，避免新手贸然入战被越级碾压 */
    let bLv = vObj.bossLv || 0;
    let bRealmTxt = R[Math.min(11, bLv >> 2)] + S[bLv % 4];
    let diffLv = bLv - G.lv;
    let diffHint = diffLv >= 2
      ? `<span class="r">⚠ 强敌较高，建议先闭关或备好法器丹药再战</span>`
      : diffLv <= -2
        ? `<span class="g">✓ 游刃有余</span>`
        : `<span class="g">势均力敌，可一战</span>`;
    let powerBar = `<br><small>本卷敌首：<b>${vObj.boss}</b>（约 ${bRealmTxt}） · ${diffHint}</small>`;
    ms.choiceClaimed = ms.choiceClaimed || {};
    /* 清理主线选项中直白剧透后续卷数的括号提示，并将抉择改为全宽剧情卡片 */
    const cleanStoryTip = (tip) => String(tip || "").replace(/[，,]?\s*(开启第\d+卷[^）)]*|第\d+卷将[^）)]*)/g, "").replace(/（\s*）/g, "");
    let cards = validOpts.map((op) => ({
      title: op.label,
      desc: cleanStoryTip(op.tip) + (ms.choiceClaimed[v] ? "（本卷立场奖励已领，重战不再重复发放）" : ""),
      fn: () => {
        ms.choices[v] = op.k;
        if (!ms.choiceClaimed[v]) {
          ms.choiceClaimed[v] = 1;
          if (op.rep) G.rp[op.rep[0]] = (G.rp[op.rep[0]] || 0) + op.rep[1];
          if (op.st) G.s[op.st[0]] = (G.s[op.st[0]] || 5) + op.st[1];
          if (op.gold) { G.g += op.gold; recordEcon("in", "主线抉择", op.gold); }
          if (op.expPct) gx(NEED() * op.expPct);
        }
        let bMult = vObj.novice ? 0.85 : ((v === 6 && ms.choices[3] === "purge") ? 0.85 : 1.05);
        if (Array.isArray(G.killedNpcs) && G.killedNpcs.length) bMult *= 0.88;
        if (G.demonBranch === "saved") bMult *= 0.9;
        dg = null;
        fight(vObj.boss, vObj.bossLv, "n", bMult, 1, 0, "story_v" + v, vObj.novice ? { noBm: 1 } : undefined);
        return 0;
      }
    }));

    /* 若境界大幅超越该卷，提供高境直通补救，绝不锁死 */
    if (G.lv >= vObj.reqLv + 4) {
      cards.push({
        title: "【高境直通】以无上神通平推此段因果",
        desc: "境界远超本卷，直接跳过强敌推进剧情",
        fn: () => { onStoryBossWin(v); return 0; }
      });
    }
    let node = nd(`<b>九卷主线 · 第${v}卷「${vObj.title}」</b><br>${vObj.desc}${powerBar}${extraHint}`, null, [["暂缓推进", () => 0]]);
    node.cards = cards;
    dg = node;
    ui();
  };

  /* ---------- 任务系统 (tab == 9) ---------- */
  const V1Q = [
    ["lsn", "柳三娘的灵酒", (s) => s.q === 1 ? ["a", "采青灵草×5，交给青云镇柳三娘"] : s.q >= 2 ? ["d", "已交付"] : null],
    ["zdc", "城北山贼", (s) => s.q === 1 ? ["a", "出城剿灭山贼头目（青云镇·赵大川）"] : s.q >= 2 ? ["d", "贼首已伏诛"] : null],
    ["zzs", "宗门文书", (s) => s.q === 1 ? ["a", "将宗门文书交给天都城秦校尉"] : s.q === 2 ? ["a", "回青云镇向周执事复命"] : s.q >= 3 ? ["d", "已复命"] : null],
    ["sxc", "小锤的心愿", (s) => s.q === 1 ? ["a", "交付精钢×3给天工城石小锤"] : s.q === 2 ? ["a", "回答石小锤的问题"] : s.q >= 3 ? ["d", "了结"] : null],
    ["qxw", "皇城夜巡", (s) => s.q === 1 ? ["a", "夜巡缉拿魔道探子（天都城·秦校尉）"] : s.q >= 2 ? ["d", "探子已擒"] : null],
    ["ag", "沙路清剿", (s) => s.q === 1 ? ["a", "清剿沙尸群（黄沙城·阿古）"] : s.q >= 2 ? ["d", "沙路已通"] : null],
    ["yd", "阿妹的药", (s) => s.q === 1 ? ["a", "交付二阶妖丹×3给百蛮城岩朵"] : s.q >= 2 ? ["d", "阿妹痊愈"] : null],
    ["ycs", "蓬莱守夜", (s) => s.q === 1 ? ["a", "击退夜袭海妖（东海蓬莱·云裳）"] : s.q >= 2 ? ["d", "渔村平安"] : null]
  ];

  W.qList = function () {
    let r = [];
    if (G.bty) r.push({ n: "悬赏：" + G.bty.n, st: "active", d: "前往" + G.bty.loc + "历练时可能遭遇，酬金" + fm(G.bty.rw) });
    if (G.sq) r.push({ n: "宗门外派：" + G.sq.n, st: "active", d: "前往" + G.sq.loc + "历练讨伐，贡献" + G.sq.rw });
    V1Q.forEach(([id, n, f]) => {
      let s = G.npc[id];
      if (!s) return;
      let x = f(s);
      if (x) r.push({ n, st: x[0] === "a" ? "active" : "done", d: x[1], who: NPC[id].n + "@" + NPC[id].loc });
    });
    let m = QH("list");
    if (Array.isArray(m)) r.push(...m);
    return r;
  };

  W.qUI = function () {
    let ms = ensureMainStory();
    let curVolObj = STORY_VOLUMES.find((x) => x.vol === (ms.vol || 1));
    let doneCount = Object.keys(ms.done || {}).length;
    let storyBox = `<div class="cd"><b>九卷主线剧情</b>（已完成 ${doneCount}/9 卷）${bar(doneCount, 9, "#c9a227")}` +
      (ms.ended
        ? `<small class="g">终局达成：<b>${ms.ended}</b></small>`
        : curVolObj
          ? `<small>当前：<b>第${curVolObj.vol}卷 · ${curVolObj.title}</b>（需${curVolObj.needAsc ? "飞升仙界·" : ""}${R[Math.min(11, curVolObj.reqLv >> 2)] + S[curVolObj.reqLv % 4]}）</small>`
          : "") +
      `</div>`;

    let r = qList();
    let A = r.filter((x) => x.st === "active");
    let RM = r.filter((x) => x.st === "romance");
    let D = r.filter((x) => x.st === "done" || x.st === "failed");
    const f = (x) => `<div class="row"${x.st === "romance" ? ` data-i="${act(() => openSub(13, 9))}"` : ""}><b>${x.n}</b><small>${x.d || ""}${x.who ? "　·" + x.who : ""}</small><i>${x.st === "done" ? "✓" : x.st === "failed" ? "✗" : x.st === "romance" ? "情缘 ›" : ""}</i></div>`;
    let hint = A.slice(0, 2).map((x) => "【" + x.n + "】" + String(x.hint || x.d || "").replace(/<[^>]+>/g, ""));
    if (G.lv === 35 && !G.ascended) hint.push(G.x >= NEED() ? "修为圆满，前往" + SKY() + "踏上飞升台，渡九九雷劫即可飞升仙界" : "大乘圆满后可飞升：修为" + Math.floor(G.x / NEED() * 100) + "%，圆满后前往" + SKY());
    else if (G.lv % 4 === 3 && G.x >= NEED()) hint.push("修为圆满，可冲击瓶颈" + (jlHere() ? "（聚灵阵加持中）" : "——先布聚灵阵可提高成功率"));
    let bs = LC().mon && LC().mon.find((x) => x[2]);
    if (bs && G.bc[G.loc] !== YR()) hint.push("此地首领【" + bs[0].replace("★", "") + "】可挑战");
    if (G.f.sect && curSectObj().ranks[G.sr + 1] && G.st >= curSectObj().ranks[G.sr + 1].sc) hint.push("宗门贡献已够晋升" + curSectObj().ranks[G.sr + 1].n);

    let btns = [];
    if (!ms.ended) btns.push([`★ 推进主线：第${ms.vol}卷`, advanceStory]);
    if (!G.demonBranch) btns.push(["探查：林间魔修传闻", triggerDemonBranchEvent]);
    btns.push(["返回", () => { tab = 0; ui(); }]);

    let karmaNotes = [];
    if (G.demonBranch === "saved") karmaNotes.push("• 魔道暗线：已救下重伤魔修，主线逢劫可得魔渊暗助");
    else if (G.demonBranch === "slain") karmaNotes.push("• 正道伏魔：林间斩杀逃窜魔修，深受正道赏识");
    if (G.ancientLore) karmaNotes.push("• 上古传承：已参悟剑仙残魂/太古真意，飞升可开启第四至高结局");
    if (Array.isArray(G.killedNpcs) && G.killedNpcs.length) karmaNotes.push(`• 生死因果：亲手格杀重要人物（${G.killedNpcs.join("、")}），改写后续主线走向`);
    if (G.masterDisciple) karmaNotes.push(`• 跨世师徒：前世高徒「${G.masterDisciple}」现已重逢护道`);
    let karmaBox = `<div class="cd"><b>☯ 天地因果与奇遇分支</b><br><small>${karmaNotes.join("<br>") || "尚未牵动重大分支因果（可探查魔修传闻、或入上古剑仙遗府、或格杀宿敌）"}</small></div>`;

    let rmBlock = RM.length ? `<div class="sub">情缘动态（${RM.length}）</div>${RM.map(f).join("")}` : "";
    let dBlock = `<div class="sub">已完结（${D.length}）</div>${D.map(f).join("") || "<div class='row'><small>暂无已完结任务</small></div>"}`;
    return [storyBox + karmaBox + `<div class="cd"><b>当前目标</b><br><small>${hint.join("<br>") || "多去城中走走，与人交谈，或许会有新的际遇。"}</small></div><div class="sub">进行中（${A.length}）</div>${A.map(f).join("") || "<div class='row'><small>暂无</small></div>"}${rmBlock}${dBlock}`, btns];
  };

  /* ---------- 红颜情缘与多维人物关系 (tab == 13 · 统一准入检查 + 含蓄表现 + 防重复点击刷好感) ---------- */
  W.romOpen = function (x) {
    let R_ = W.RomanceModule, o = [], nid = NPC[x.id] ? x.id : null;
    if (nid && R_ && typeof R_.romanceActions === "function") {
      try { o = R_.romanceActions(x.id) || []; } catch (e) { console.error(e); }
    }
    syncRomFavor(x.id);
    if (x.id === "ay" && NPC.ay) NPC.ay.d = "双十年华的卜者，坐在城墙根下摆着一张卦摊，眼睛亮得过分。";
    let favVal = fv(x.id);
    let isMarried = !!(typeof COUPLES !== "undefined" && COUPLES && COUPLES[x.id]);
    let cpInfo = isMarried ? COUPLES[x.id] : null;
    let pRel = typeof getPlayerRel === "function" ? getPlayerRel(x.id) : "普通";
    pRel = isMarried ? (pRel === "道侣" || x.st === "partner" || favVal >= 110 ? "暗中私契" : favVal >= 50 ? "暧昧私情" : pRel) : (x.st === "partner" ? "道侣" : x.st >= 3 && pRel === "普通" ? "定情" : pRel);
    let isDead = x.st === "dead" || x.st === "gone" || (nid && NDEAD(nid));
    let isEnemy = pRel === "死敌" || favVal < 0;
    let isAdult = Math.floor(18 + G.m / 12) >= 18;
    let sc = INTIMATE_SCENES[x.id];
    let here = (x.loc && G.loc === (nid ? npcLoc(nid) : x.loc)) || G.companion === x.id;
    if (W.IntimacyModule && here) {
      try { o = o.concat(IntimacyModule.actions(x.id) || []); } catch (e) { console.error("Intimacy actions:", e); }
    }

    if (isDead) {
      dg = nd(`<b>${x.n}</b><br><small>${x.st === "dead" || (nid && NDEAD(nid)) ? "斯人已逝，尘缘已杳。" : "缘分已尽，她已远去。"}</small>`);
      return ui();
    }
    if (isEnemy && nid) {
      dg = nRoot(nid);
      return ui();
    }

    if (EXTRA_FEMALES[x.id] && here) {
      o.push(["【情】月下叙话（每月计1次）", () => {
        let s = ns(x.id);
        let addStr = mOnce(s, "mFlirt") ? af(x.id, 5 + Math.floor((G.s.魅力 || 6) / 3)) : "（本月情意已叙，多次点击不重复叠好感）";
        L(`【情缘】你与${x.n}月下清谈对酌${addStr}。`, "g");
        let moonTxt = (W.JT_FEM_MIND && W.JT_FEM_MIND.getMoonChat) ? W.JT_FEM_MIND.getMoonChat(x.id) : `月华微凉，${x.n}含笑为你斟满一盏灵茶，眉眼间尽是盈盈柔意。`;
        return nd(`${moonTxt}<br><br><small class="g">${addStr}</small>`, nid);
      }]);
      o.push(["【情】赠送情物", () => gift(x.id)]);
    }

    if (!o.length) {
      let btns = [], canGo = x.loc && L_[x.loc] && G.loc !== x.loc && (!L_[x.loc].sect || G.f.sect);
      if (canGo) btns.push(["前往" + x.loc, () => { go(x.loc); return 0; }]);
      if (x.st === "unmet" && nid && npcLoc(nid) === G.loc) btns.push(["拜访" + x.n, () => nRoot(nid)]);
      btns.push(["返回", () => 0]);
      let lookTxt = FEM_LOOKS[x.id] ? `<br><small><b>风姿气度：</b>${FEM_LOOKS[x.id]}</small>` : "";
      let msg = x.st === "unmet" ? `${x.d ? x.d + "<br>" : ""}${lookTxt}<br><small>尚未结识：${x.hint || ("常居" + (x.loc || ""))}</small>` : "此刻" + (x.loc ? "在" + x.loc : "不在身边") + "。须亲往其所在之处，方能与之叙话。" + lookTxt;
      dg = nd(`<b>${x.n}</b>　<small>${x.stage || ""} · 好感 ${favVal}/200</small><br>${msg}`, null, btns);
    } else {
      if (here && sc) {
        if (!isAdult) {
          o.push(["【情缘提示】年岁未满十八", () => nd(`你今年尚不满十八岁，须成年后方可开启深层红尘情缘与双修之契。`, nid)]);
        } else {
          let isHusbDead = isMarried && ns(x.id).husbDead;
          if (favVal >= 20 && !EXTRA_FEMALES[x.id]) {
            o.push([isHusbDead ? "【慰藉】陪寡居的她轻声宽解（每月计1次）" : isMarried ? "【偷香】避人耳目低声调笑（每月计1次）" : "【情】携手清谈（每月计1次）", () => {
              let s = ns(x.id);
              let addStr = mOnce(s, "mFlirt") ? af(x.id, 4 + Math.floor((G.s.魅力 || 6) / 3)) : "（本月情意已叙，不重复叠好感）";
              L(`【${isHusbDead ? "宽慰" : isMarried ? "偷香" : "情缘"}】你与${x.n}${isHusbDead ? "轻声相伴宽慰" : isMarried ? "趁旁人不备低声私语" : "携手共赏夜景"}${addStr}。`, "g");
              let isFriendHusb = isMarried && !isHusbDead && fv("h_" + x.id) >= 30;
              let flirtTxt = (W.JT_FEM_MIND && W.JT_FEM_MIND.getIntimateScene(x.id, "flirt", isFriendHusb))
                || (isMarried
                  ? `趁着四周无人注意，你与${x.n}低声私语贴耳试探。`
                  : `晚风轻拂，你与${x.n}并肩而行，相视一笑尽在不言中。`);
              return nd(`${flirtTxt}<br><br><small class="g">${addStr}</small>`, nid);
            }]);
          }
          let husbHereRom = isMarried && !isHusbDead && W.JT_FEM_MIND && W.JT_FEM_MIND.isHusbandPresent(x.id);
          if (husbHereRom) {
            o.push([`⚠ 其夫【${cpInfo.husband}】此刻在侧（无法偷偷幽会/双修，可前往城中拜访了断）`, () => {
              if (nid) { dg = nRoot(nid); ui(); }
            }]);
          }
          if (favVal >= 70 && !husbHereRom) {
            o.push([isHusbDead ? "★ 素室相依（抚慰孤苦，乘机温存）" : isMarried ? "★ 暗室幽会（避开其夫私会）" : "★ 红袖添香（静室夜话）", () => {
              if (mon(0.2)) return 0;
              let s = ns(x.id);
              let addStr = mOnce(s, "mBed") ? af(x.id, 10 + Math.floor((G.s.魅力 || 6) / 2)) : "（本月静室私会已计一次好感）";
              G.hp = HP(); G.mp = MP();
              L(`【${isHusbDead ? "素室温存" : isMarried ? "暗室私会" : "温存"}】${isHusbDead ? "素灯之下与寡居的" + x.n + "相依宽慰" : isMarried ? "避人耳目与" + x.n + "紧闭房门私会" : "红烛摇曳下，你与" + x.n + "相依守夜"}，神魂舒泰${addStr}。`, "g");
              let isFriendHusb = isMarried && !isHusbDead && fv("h_" + x.id) >= 30;
              let bedTxt = W.JT_FEM_MIND ? W.JT_FEM_MIND.getIntimateScene(x.id, "bed", isFriendHusb) : null;
              if (!bedTxt) {
                try { bedTxt = W.ERO_SCENES && ERO_SCENES.get(x.id, "bed"); } catch (e) { bedTxt = null; }
                if (!bedTxt) bedTxt = `红烛静燃，${x.n}依偎在你肩头细数流年过往，一夜静谧温存，晨起精神百倍。`;
              }
              return nd(`${bedTxt}<br><br><small class="g">气血灵力全满！${addStr}</small>`, nid);
            }]);
          }
          if (favVal >= 90 && (!isMarried || isHusbDead)) {
            if (G.companion === x.id) {
              o.push(["告别同行（让她回原处）", () => { G.companion = null; L(`【同行】${x.n}依依不舍地与你暂别。`, "mu"); return nd(`${x.n}替你理了理衣襟：“道途保重，随时传音呼唤。”`, nid); }]);
            } else {
              o.push(["❤ 邀她随身同行（游历助战）", () => { G.companion = x.id; L(`【同行】${x.n}答应随你一同闯荡九州，随时可并肩合击！`, "g"); return nd(`${x.n}欣然点头：“无论天涯海角，我都陪在你身侧。”`, nid); }]);
            }
          }
          if ((favVal >= 110 || x.st === "partner") && !husbHereRom) {
            o.push([isHusbDead ? "★ 孤夜私修（水到渠成，共参阴阳）" : isMarried ? "★ 屏息私修（偷香共参阴阳）" : "★ 阴阳双修（每月计好感1次）", () => {
              if (mon(0.5)) return 0;
              let s = ns(x.id);
              if (isMarried) {
                if (typeof setPlayerRel === "function") setPlayerRel(x.id, "暗中私契");
              } else {
                G.f.dao = x.n;
                if (typeof setPlayerRel === "function") setPlayerRel(x.id, "道侣");
              }
              let mult = (G.con === "纯阳圣体" || G.con === "合欢魔种") ? 1.6 : 1.0;
              let expG = Math.floor(NEED() * (0.25 + favVal / 500) * mult);
              gx(expG);
              let addStr = mOnce(s, "mDual") ? af(x.id, 6) : "（本月双修好感已计）";
              if (G.con === "合欢魔种" && ch(0.3)) { G.s.根骨++; L("【合欢魔种】阴阳相济，根骨+1！", "g"); }
              L(`【${isHusbDead ? "孤夜私修" : isMarried ? "偷香私修" : "双修"}】你与${x.n}真元交融，共参阴阳大道，获得修为 ${fm(expG)} 点${addStr}！`, "g");
              let isFriendHusb = isMarried && !ns(x.id).husbDead && fv("h_" + x.id) >= 30;
              let dualTxt = W.JT_FEM_MIND ? W.JT_FEM_MIND.getIntimateScene(x.id, "dual", isFriendHusb) : null;
              if (!dualTxt) {
                if (isMarried) {
                  let hName = cpInfo ? cpInfo.husband : "她夫君";
                  dualTxt = x.id === "lsn"
                    ? `账房门窗紧闭，柳三娘生怕灵光外泄惊动院外擦剑的${hName}，只好紧紧贴近你压抑真元波动。`
                    : `顾忌${hName}随时可能折返，${x.n}强忍羞耻与紧张，与你屏息压制灵光运转周天。`;
                } else {
                  try { dualTxt = W.ERO_SCENES && ERO_SCENES.get(x.id, "dual"); } catch (e) { dualTxt = null; }
                  if (!dualTxt) dualTxt = `灵光交织成环，你与${x.n}盘膝对坐，气息周流百脉，如阴阳合璧般共入玄妙大道之境。`;
                }
              }
              return nd(`${dualTxt}<br><br><small class="g">修为 +${fm(expG)}！${addStr}</small>`, nid);
            }]);
          }
          if (favVal >= 150 && x.st !== "partner" && EXTRA_FEMALES[x.id] && (!isMarried || isHusbDead)) {
            o.push(["❤ 结为道侣（两情相悦）", () => {
              G.f.dao = x.n;
              G.f["dao_" + x.id] = 1;
              if (typeof setPlayerRel === "function") setPlayerRel(x.id, "道侣");
              L(`【道侣】你与${x.n}正式结为道侣，此后同修大道，共赴长生！`, "g");
              addBio("结为道侣", `与${x.n}结为道侣，共参长生大道。`);
              return nd(`红绸映照，${x.n}含羞执起你的手：“自今日起，结发同心，共证长生。”`, nid);
            }]);
          }
        }
      }
      let isHusbDeadRom = !!(isMarried && ns(x.id).husbDead);
      let isForcedLowRom = !!(ns(x.id).forced && favVal < 100);
      let lookHeader = FEM_LOOKS[x.id] ? `<br><small><b>风姿：</b>${FEM_LOOKS[x.id]}</small>` : "";
      let spouseTag = isMarried && cpInfo
        ? (isHusbDeadRom ? ` · <span class="mu">寡居（原配：${cpInfo.husband}·已故）</span>` : ` · <span class="r">有夫之妇（夫：${cpInfo.husband}）</span>`)
        : "";
      let forcedTag = isForcedLowRom ? ` · <span class="r">曾遭强迫·心存芥蒂</span>` : "";
      dg = qn({ title: "【情】" + x.n, t: `<small>${[pRel, x.stage, x.qy, "好感 " + favVal + "/200"].filter(Boolean).join(" · ")}${spouseTag}${forcedTag}</small>${lookHeader}`, c: o.concat([["返回", () => 0]]) }, nid);
    }
    ui();
  };

  let romFilter = "all";
  W.romUI = function () {
    let R_ = W.RomanceModule, l = [];
    try { l = R_ && typeof R_.romanceList === "function" ? R_.romanceList() : []; } catch (e) { console.error(e); }
    l = Array.isArray(l) ? l : [];
    Object.values(EXTRA_FEMALES).forEach((ef) => {
      let favV = fv(ef.id), isP = !!(G.f && G.f["dao_" + ef.id]), isDead = NDEAD(ef.id);
      let stg = isDead ? "已故" : isP ? "道侣" : favV >= 130 ? "定情" : favV >= 90 ? "倾心" : favV >= 50 ? "知己" : favV > 0 ? "相识" : "未结识";
      l.push({ id: ef.id, n: ef.n, met: favV > 0, stage: stg, st: isDead ? "dead" : isP ? "partner" : favV > 0 ? "met" : "unmet", yuan: "红尘仙缘", qy: favV >= 140 ? "生死相许（可双修）" : favV >= 90 ? "情意渐浓" : favV >= 50 ? "渐生情愫" : "初识心动", stance: ef.stance, age: ef.age, life: "修士", loc: npcLoc(ef.id) || ef.loc, likes: ef.likes, hint: "前往" + ef.loc + "拜访" + ef.n, d: ef.per });
    });
    /* 排序优化：同城已结识 → 已结识（好感降序）→ 同城未结识 → 其他未结识 */
    const isMet = (x) => (x.st !== "unmet" && x.stage !== "未结识") || fv(x.id) > 0;
    const isHere = (x) => {
      let curLoc = NPC[x.id] ? npcLoc(x.id) : x.loc;
      return curLoc === G.loc || G.companion === x.id;
    };
    l.sort((a, b) => {
      let sa = (isMet(a) ? 2 : 0) + (isHere(a) ? 1 : 0);
      let sb = (isMet(b) ? 2 : 0) + (isHere(b) ? 1 : 0);
      if (sb !== sa) return sb - sa;
      return fv(b.id) - fv(a.id);
    });
    let metCnt = l.filter(isMet).length;
    let hereCnt = l.filter(isHere).length;
    let shown = romFilter === "met" ? l.filter(isMet) : romFilter === "here" ? l.filter(isHere) : l;

    const E_ = (t) => String(t == null ? "" : t);
    const row = (k, v) => v ? `<div class="rg"><span>${k}</span><em>${E_(v)}</em></div>` : "";
    let f = (x) => {
      syncRomFavor(x.id);
      let favVal = fv(x.id), pRel = typeof getPlayerRel === "function" ? getPlayerRel(x.id) : "普通";
      let met = isMet(x), here = isHere(x);
      let isMarried = !!(typeof COUPLES !== "undefined" && COUPLES && COUPLES[x.id]);
      let isHusbDead = !!(isMarried && ns(x.id).husbDead);
      let nsObj = ns(x.id);
      let isForcedResent = !!(nsObj.hate >= 1 || (nsObj.forced && favVal < 100 && (!nsObj.complexEmotion || nsObj.complexEmotion === "畏恨交织")));
      let emoTag = nsObj.complexEmotion ? `<span class="fl${isForcedResent ? " r" : " g"}">${E_(nsObj.complexEmotion)}</span>` : "";
      let simObj = G.npcSim && G.npcSim[x.id];
      let simRealm = simObj ? R[Math.min(8, simObj.lv >> 2)] + S[simObj.lv % 4] : "";
      /* 统一寿元与修为展示：若 npcSim 已带境界则同步显示，避免「凡人」与「炼气后期」设定冲突 */
      let lifeShown = x.life;
      if (simRealm) {
        lifeShown = String(x.life || "").startsWith("凡人")
          ? `${simRealm}（微末散修·${String(x.life).replace(/^凡人·?/, "")}）`
          : String(x.age || "").includes(simRealm) ? "修士" : `${simRealm}·修士`;
      }
      let off = x.st === "dead" || x.st === "gone" || NDEAD(x.id);
      let lookStr = FEM_LOOKS[x.id] ? String(FEM_LOOKS[x.id]).replace(/双十年华/g, "眉眼灵动") : "";
      /* 未结识卡片精简为紧凑 3 行，去除重复表达“尚未结识”的冗余行 */
      if (!met && !off) {
        return `<div class="rm" style="padding:8px 10px" data-i="${act(() => romOpen(x))}">
          <div class="rh"><b>${E_(x.n)}</b><span class="tg">未结识</span>${here ? "<span class='fl g'>同城</span>" : ""}${isMarried ? "<span class='fl r'>有夫之妇</span>" : ""}<i>${E_(x.loc || "")} ›</i></div>
          ${lookStr ? `<div class="ry" style="margin-top:3px">${E_(lookStr)}</div>` : ""}
          <div style="font-size:12px;color:var(--mu);margin-top:2px">${E_(x.hint || ("可前往" + (x.loc || "九州") + "拜访"))}</div>
        </div>`;
      }
      let pct = Math.min(100, Math.max(0, Math.floor(Math.max(0, favVal) / 200 * 100)));
      let nextGate = favVal < 20 ? (isHusbDead ? "20（素室相伴）" : isMarried ? "20（避人偷香）" : "20（携手清谈）") : favVal < 50 ? "50（知己）" : favVal < 70 ? (isHusbDead ? "70（素室相依）" : isMarried ? "70（暗室幽会）" : "70（静室夜话）") : favVal < 110 ? (isHusbDead ? "110（孤夜私修）" : isMarried ? "110（屏息私修）" : "110（阴阳双修）") : favVal < 200 ? "200（生死相依）" : "已达巅峰";
      let fl = (here ? "<span class='fl g'>同城</span>" : "") +
        (NPC[x.id] && NPC[x.id].tag ? `<span class="fl">${E_(NPC[x.id].tag)}</span>` : "") +
        (isMarried
          ? (isHusbDead
              ? `<span class='fl'>寡居</span>${pRel === "暗中私契" || favVal >= 110 ? "<span class='fl'>暗中私契</span>" : ""}`
              : `<span class='fl r'>有夫之妇</span>${pRel === "暗中私契" || favVal >= 110 ? "<span class='fl'>暗中私契</span>" : ""}`)
          : (x.st === "partner" || pRel === "道侣" ? "<span class='fl g'>道侣</span>" : "")) +
        (emoTag || (isForcedResent ? "<span class='fl r'>心存芥蒂</span>" : "")) +
        (pRel === "挚友" || pRel === "师徒" ? `<span class='fl'>${pRel}</span>` : "") +
        (pRel === "死敌" ? "<span class='fl r'>死敌</span>" : "") +
        (favVal >= 70 && x.st !== "partner" && !off && pRel !== "死敌" ? `<span class='fl g'>${isHusbDead ? "可相依" : isMarried ? "可幽会" : "可夜话"}</span>` : "") +
        (x.cold ? "<span class='fl r'>冷战</span>" : "") +
        (x.danger ? "<span class='fl r'>有难</span>" : "") +
        (x.st === "dead" || NDEAD(x.id) ? "<span class='fl'>已故</span>" : x.st === "gone" ? "<span class='fl'>已离去</span>" : "");
      return `<div class="rm${off ? " off" : ""}" data-i="${act(() => romOpen(x))}">
        <div class="rh"><b>${E_(x.n)}</b><span class="tg">${E_(x.stage)}</span>${fl}<i>好感 ${favVal}/200 ›</i></div>
        ${bar(Math.max(0, favVal), 200, "#c0607a")}
        <div style="font-size:12px;color:var(--mu);margin-top:2px">情缘进度：<b>${pct}%</b>（关系：${pRel} · 下一节点：${nextGate}）</div>
        ${x.qy ? `<div class="ry">${E_(x.qy)}</div>` : ""}
        ${row("缘分", x.yuan)}
        ${row("态度", x.stance && x.stance !== "未知" ? x.stance : "尚未表露")}
        ${row("年岁", [x.age, lifeShown].filter(Boolean).join(" · "))}
        ${row("所在", (x.loc || x.who || "") + (x.danger ? "（" + x.danger + "有难，速去）" : ""))}
        ${row("风姿", lookStr)}${row("喜好", x.likes)}
        ${x.d || x.desc ? `<div class="ry">${E_(x.d || x.desc)}</div>` : ""}
      </div>`;
    };
    let filterSeg = `<div class="seg"><span class="${romFilter === "all" ? "on" : ""}" data-i="${act(() => { romFilter = "all"; ui(); })}">全部(${l.length})</span><span class="${romFilter === "met" ? "on" : ""}" data-i="${act(() => { romFilter = "met"; ui(); })}">已结识(${metCnt})</span><span class="${romFilter === "here" ? "on" : ""}" data-i="${act(() => { romFilter = "here"; ui(); })}">同城(${hereCnt})</span></div>`;
    return [`<div class="cd"><b>红颜情缘与人物关系</b>${G.f.dao ? "　<small class='g'>道侣同修中（" + G.f.dao + "）</small>" : ""}<br><small>已结识与同城人物自动置顶。信物、情笺、洞府日常和合卺大典集中在「红袖同心」。</small></div>${filterSeg}` +
      (shown.map(f).join("") || `<div class="row"><small>当前筛选下暂无红颜。多与城中人物往来，或许会遇见命中之人。</small></div>`), [["❤ 红袖同心", () => openSub(18, 13)], ["返回", () => goBack()]]];
  };
})(window);
