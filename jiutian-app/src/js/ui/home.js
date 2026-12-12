/* ==== js/ui/home.js ==== */
/**
 * @file home.js
 * @description 首页、命格与流派创建、行动主页与修仙传记界面
 */
(function (W) {
  "use strict";

  W.home = function () {
    document.body.className = "";
    G = null;
    cur = null;
    dg = null;
    shop = 0;
    PA = [];
    $("#tb").style.display = "none";
    ["#fc", "#sc", "#ml", "#lg"].forEach((x) => { $(x).innerHTML = ""; });
    let tEl = $("#toast"); if (tEl) tEl.className = "";
    $("#st").innerHTML = `<div class="cd hero"><div class="hero-seal">仙</div><h1 class="hero-title">九天仙途</h1><div class="hero-sub">红尘卷 · v__APP_VERSION__ <span class="tg tg-18">18+</span></div><p class="hero-lore">${LORE}</p><div class="hero-note">本作含成人向情感描写，角色均为成年人且两情相悦；尺度可在「更多 → 情趣尺度」调整。</div></div>`;

    let allFull = true;
    let slotCards = "";
    [1, 2, 3].forEach((i) => {
      let raw = null;
      try { raw = localStorage.getItem(SK(i)); } catch (e) {}
      let s = ld(i), d = ldD(i);
      if (s) {
        let realmTxt = R[Math.min(11, s.lv >> 2)] + S[s.lv % 4];
        let ageTxt = Math.floor(18 + (s.m || 0) / 12);
        let pTag = s.path || "散修";
        slotCards += `<div class="slot-card" data-i="${act(() => { G = s; G.slot = i; if (typeof ensureNpcSim === "function") ensureNpcSim(); offlineCheck(); seenLc = G.lc || (Array.isArray(G.log) ? G.log.length : 0); tab = 0; ui(); })}">` +
          `<div class="slot-badge">槽${i}</div>` +
          `<div class="slot-info"><b>${s.n || "无名子"} <small class="tg">${realmTxt}·${pTag}</small></b>` +
          `<small>${s.loc || "青云镇"} · ${ageTxt}岁 · 灵石 ${fm(s.g || 0)}</small></div>` +
          `<div class="slot-act">继续 ›</div></div>`;
      } else if (raw) {
        allFull = false;
        slotCards += `<div class="slot-card" data-i="${act(() => badUI(i, raw))}"><div class="slot-badge">槽${i}</div><div class="slot-info"><b class="r">存档损坏</b><small>点击尝试修复或恢复滚动备份</small></div><div class="slot-act">处理 ›</div></div>`;
      } else if (d) {
        allFull = false;
        slotCards += `<div class="slot-card" data-i="${act(() => deadUI(i))}"><div class="slot-badge">槽${i}</div><div class="slot-info"><b>轮回存档 · ${d.G.n}</b><small>可携前世遗泽转世重修</small></div><div class="slot-act">轮回 ›</div></div>`;
      } else {
        allFull = false;
        slotCards += `<div class="slot-card empty" data-i="${act(() => { slot = i; create(); })}"><div class="slot-badge">槽${i}</div><div class="slot-info"><b>空档 · 开启新仙途</b><small>创建新角色，自选流派、体质与出身</small></div><div class="slot-act">新建 ›</div></div>`;
      }
    });

    $("#pn").innerHTML = `<div class="cd" style="padding:6px 10px"><small>存档保存在本机浏览器并自动维护滚动备份，支持导出离线代码。${lg() ? "<br>已历 <b>" + lg() + "</b> 世轮回，新角色悟性略有增益。" : ""}</small></div>${slotCards}`;

    let a = [];
    let themeLabel = typeof getThemeLabel === "function" ? getThemeLabel() : "跟随系统";
    a.push(["📥 导入存档", impUI]);
    a.push([`🌗 主题：${themeLabel}`, () => { if (typeof cycleTheme === "function") cycleTheme(); home(); }]);
    if (allFull) {
      a.push(["⚙ 满档管理（清理/覆盖）", slotManagerUI]);
    }
    AB(a);
  };

  W.slotManagerUI = function () {
    document.body.className = "";
    G = null; cur = null; dg = null; shop = 0;
    PA = [];
    $("#tb").style.display = "none";
    ["#fc", "#sc", "#ml", "#lg"].forEach((x) => { $(x).innerHTML = ""; });
    $("#st").innerHTML = `<div class="cd"><h2>存档槽位管理</h2><p>当前三个存档槽位均已占满。您可以选择清空或覆盖某个槽位来开启全新仙途：</p></div>`;
    let cards = [1, 2, 3].map((i) => {
      let s = ld(i), raw = null;
      try { raw = localStorage.getItem(SK(i)); } catch (e) {}
      let title = s ? `${s.n}（${R[Math.min(11, s.lv >> 2)] + S[s.lv % 4]}）` : raw ? "存档损坏" : "空槽位";
      return `<div class="slot-card" data-i="${act(() => {
        if (confirm(`确定要清空/覆盖槽${i}的存档吗？此操作不可恢复。`)) {
          try { localStorage.removeItem(SK(i)); localStorage.removeItem(SK(i) + "_bak"); localStorage.removeItem("xxD" + i); } catch (e) {}
          slot = i;
          create();
        }
      })}"><div class="slot-badge">槽${i}</div><div class="slot-info"><b>${title}</b><small>点击清空并新建角色</small></div><div class="slot-act r">覆盖 ›</div></div>`;
    }).join("");
    $("#pn").innerHTML = cards;
    AB([["返回首页", home]]);
  };

  W.create = function () {
    document.body.className = "";
    rr = rr || roll();
    $("#tb").style.display = "none";
    $("#pn").innerHTML = "";
    $("#lg").innerHTML = "";
    let con = CONSTITUTIONS[selCon] || Object.values(CONSTITUTIONS)[0];
    let org = ORG[selOrg] || Object.values(ORG)[0];
    if (!PATHS[selPath]) selPath = "剑修";
    let pth = PATHS[selPath];
    let used = Object.values(allocS).reduce((a, b) => a + b, 0);
    let rem = con.pts - used;

    const statTips = {
      悟性: "提升修炼速度、功法参悟与炼丹锻造成功率",
      根骨: "提升气血上限、体魄成长与渡劫抗性",
      机缘: "提升奇遇触发、高品质法器掉落与稀有收益",
      道心: "提升突破成功率、抵御心魔与灵力回复",
      魅力: "提升人物初见好感与红颜情缘亲密速度"
    };
    let statRows = Object.keys(allocS).map((k) => {
      let base = (k === "道心" ? 8 : 5) +
        (k === "悟性" ? Math.min(lg(), 5) : 0) +
        (k === "机缘" && rr === "伪灵根" ? 3 : 0) +
        (con.s[k] || 0) + (org.s[k] || 0) +
        (k === "道心" && pth.bon && pth.bon.dx ? pth.bon.dx : 0);
      return `<div class="row" style="padding:6px 8px;margin-bottom:5px;cursor:default">
        <div style="flex:1;min-width:0">
          <b>${k}</b> <small>基础 ${base} + 加点 <b class="ac">${allocS[k]}</b> = <b>${base + allocS[k]}</b></small>
          <span class="stat-tip">${statTips[k] || ""}</span>
        </div>
        <button style="min-height:38px;min-width:36px;padding:4px 8px" onclick="adjStat('${k}',-1)" ${allocS[k] <= 0 ? "disabled" : ""}>-</button>
        <button style="min-height:38px;min-width:36px;padding:4px 8px" onclick="adjStat('${k}',1)" ${rem <= 0 ? "disabled" : ""}>+</button>
        <button style="min-height:38px;min-width:40px;padding:4px 6px;font-size:12.5px" onclick="adjStat('${k}',5)" ${rem <= 0 ? "disabled" : ""}>+5</button>
      </div>`;
    }).join("");

    const applyPathAlloc = () => {
      nv = $("#nm").value;
      allocS = { 悟性: 0, 根骨: 0, 机缘: 0, 道心: 0, 魅力: 0 };
      const prefMap = {
        剑修: ["根骨", "悟性", "道心"],
        法修: ["悟性", "道心", "机缘"],
        体修: ["根骨", "道心", "机缘"],
        丹修: ["悟性", "机缘", "道心"],
        阵修: ["悟性", "道心", "机缘"],
        魔修: ["根骨", "机缘", "悟性"],
        佛修: ["道心", "根骨", "悟性"]
      };
      let pf = prefMap[selPath] || ["悟性", "根骨", "机缘"];
      let p1 = Math.ceil(con.pts * 0.45), p2 = Math.floor(con.pts * 0.35), p3 = Math.max(0, con.pts - p1 - p2);
      allocS[pf[0]] = p1; allocS[pf[1]] = p2; allocS[pf[2]] = p3;
      create();
    };
    W._applyPathAlloc = applyPathAlloc;
    W._resetAlloc = () => { nv = $("#nm").value; allocS = { 悟性: 0, 根骨: 0, 机缘: 0, 道心: 0, 魅力: 0 }; create(); };

    $("#st").innerHTML = `<div class="cd">
      <h3>初入仙途 · 命格塑造</h3>
      <input id="nm" placeholder="输入道号（默认：无名子）" maxlength="8" value="${nv}" style="width:100%;font:inherit;padding:7px;box-sizing:border-box;margin-bottom:6px">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px">
        <span>灵根：<b>${rr}</b>（修炼×${ROOTS[rr]}）　<small>轮回${lg()}世</small></span>
        <button style="min-height:40px;padding:4px 12px" onclick="nv=$('#nm').value;rr=roll();create()">重掷灵根</button>
      </div>
      ${typeof ROOT_BON !== "undefined" && ROOT_BON[rr] ? `<div style="font-size:12px;color:var(--g);margin-bottom:6px">【双灵根特质】${ROOT_BON[rr].d}</div>` : `<div style="margin-bottom:4px"></div>`}
      <div class="sub">一、选择修炼流派（核心战斗与成长路线）</div>
      <div class="seg wrap">${Object.keys(PATHS).map((k) => `<span class="${k === selPath ? "on" : ""}" onclick="nv=$('#nm').value;selPathFn('${k}')">${k}</span>`).join("")}</div>
      <div style="font-size:13px;color:var(--mu);margin-bottom:6px"><b>专属资源：${pth.res}（上限${pth.maxRes}）</b> · 起手功法：${pth.startSkills.map((x) => "《" + x + "》").join("、")}<br>${pth.d}</div>
      <div class="sub">二、选择先天体质</div>
      <div class="seg wrap">${Object.keys(CONSTITUTIONS).map((k) => `<span class="${k === selCon ? "on" : ""}" onclick="nv=$('#nm').value;selCon='${k}';allocS={悟性:0,根骨:0,机缘:0,道心:0,魅力:0};create()">${k}</span>`).join("")}</div>
      <div style="font-size:13px;color:var(--mu);margin-bottom:6px">${con.d}</div>
      <div class="sub">三、选择出身背景</div>
      <div class="seg wrap">${Object.keys(ORG).map((k) => `<span class="${k === selOrg ? "on" : ""}" onclick="nv=$('#nm').value;selOrg='${k}';create()">${k}</span>`).join("")}</div>
      <div style="font-size:13px;color:var(--mu);margin-bottom:6px">${org.d}</div>
      <div class="sub" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:4px">
        <span>四、自由分配仙缘点（余 <b class="ac">${rem}</b>/${con.pts}）</span>
        <span><span class="tg" style="cursor:pointer" onclick="_applyPathAlloc()">${selPath}推荐</span> <span class="tg" style="cursor:pointer" onclick="_resetAlloc()">清零</span></span>
      </div>
      ${statRows}
    </div>`;

    AB([
      [rem > 0 ? `★ 踏入仙途（余${rem}点未分配）` : "★ 踏入仙途", () => {
        if (rem > 0 && !confirm(`还有 ${rem} 点仙缘点尚未分配，确定直接踏入仙途？`)) return;
        start(selOrg);
      }, false, { cls: "btn-primary" }],
      ["随机分配点数", () => {
        nv = $("#nm").value;
        allocS = { 悟性: 0, 根骨: 0, 机缘: 0, 道心: 0, 魅力: 0 };
        let ks = Object.keys(allocS);
        for (let i = 0; i < con.pts; i++) allocS[pick(ks)]++;
        create();
      }],
      ["返回主页", home]
    ]);
  };

  W.actionUI = function () {
    let l = LC(), age = Math.floor(18 + G.m / 12), life = LIFE[RT()] + G.lb;
    let p = "";
    if (G.awayCard) {
      let c = G.awayCard;
      p += `<section class="result-card" style="padding:8px 10px"><div class="result-title"><b>${c.title}</b><button class="result-close" onclick="G.awayCard=null;ui()">收起</button></div><small class="mu">${c.sub || ""}</small>${c.body || c.line ? `<div class="result-text">${c.body || c.line}</div>` : ""}</section>`;
    }
    let po = pathObj();
    let advList = typeof getGrowthAdvice === "function" ? getGrowthAdvice() : [];
    let advFold = false;
    try { advFold = localStorage.getItem("xxAdvFold") === "1"; } catch (_) {}
    let advHtml = advList.length
      ? `<div class="cd" style="padding:6px 9px"><div style="display:flex;justify-content:space-between;align-items:center"><small><b>📋 养成规划与引导</b>${advFold ? ` <span class="mu">（${advList[0].txt.slice(0, 16)}…）</span>` : ""}</small><span class="tg" style="cursor:pointer;flex-shrink:0;margin-left:6px" data-i="${act(() => { try { localStorage.setItem("xxAdvFold", advFold ? "0" : "1"); } catch (_) {} ui(); })}">${advFold ? "展开 ▾" : "收起 ▴"}</span></div>` +
        (advFold ? "" : `<small>` + advList.map((ad) =>
          `<div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px"><span><b class="ac">[${ad.tag}]</b> ${ad.txt}</span><span class="tg" style="cursor:pointer;flex-shrink:0;margin-left:6px" data-i="${act(ad.fn)}">${ad.btn} ›</span></div>`
        ).join("") + `</small>`) + `</div>`
      : "";
    let dgnDone = G.dgnDone && G.dgnDone[G.loc] === YR();
    let scObj = scene();
    let weHere = typeof activeWorldEventsHere === "function" ? activeWorldEventsHere() : [];
    let weHtml = weHere.map((evObj) => {
      let stTag = evObj.stage === 1 ? "起·异象" : evObj.stage === 2 ? "承·爆发" : "结·余波";
      return `<br><small class="ac">【天下风云·${stTag}】<b>${evObj.n}</b>：${evObj.desc}</small>`;
    }).join("");
    let msObj = typeof ensureMainStory === "function" ? ensureMainStory() : (G.mainStory || {});
    let storyCur = typeof STORY_VOLUMES !== "undefined" && !msObj.ended ? STORY_VOLUMES.find((v) => !(msObj.done && msObj.done[v.vol])) : null;
    let storyBar = storyCur
      ? `<div class="cd" style="padding:6px 9px;display:flex;justify-content:space-between;align-items:center;border-left:3px solid var(--ac)"><small><b>📖 主线第${storyCur.vol}卷：</b>${storyCur.title}（${storyCur.loc || "九州"}）</small><span class="tg" style="cursor:pointer;flex-shrink:0;margin-left:6px" data-i="${act(() => { tab = 9; ui(); })}">主线 ›</span></div>`
      : "";
    p += storyBar + advHtml + `<div class="cd"><b>${G.loc}</b> <small class="tg">${Z[l.z][0]}</small>　<small>${scObj.h} · ${YR()}年${G.m % 12 + 1}月</small>` +
      `${po ? `<br><small class="ac">流派：${G.path}（${po.res}机制）</small>` : ""}` +
      `${G.lv % 4 === 3 && G.x >= NEED() && G.lv < 35 ? `<br><small class="g">冲击瓶颈成功率：<b>${Math.round((typeof calcBtProb === "function" ? calcBtProb() : 0.7) * 100)}%</b>（失败将折损四成修为、三成气血并降1点道心）</small>` : ""}` +
      `<br><span style="color:var(--mu)">${scObj.t}</span>` +
      weHtml +
      `${G.zs && G.zs.loc === G.loc ? `<br><small class="g">${FM[G.zs.id].n}运转中（余${G.zs.mo}月）</small>` : ""}` +
      `${G.df && G.df.loc === G.loc ? `<br><small class="g">洞府 Lv${G.df.lv}${G.df.jl ? "（永久聚灵阵）" : ""}</small>` : ""}` +
      `${age >= life - 10 ? `<br><small class="r">⚠ 寿元将尽（仅余${Math.max(0, life - age)}年），速求延寿或突破！</small>` : ""}` +
      `</div>`;

    let chat = chatter();
    if (chat) p += `<div class="cd"><small class="mu">${chat}</small></div>`;

    /* 主屏补充最近 3 条实时行动动态，解决行动后无反馈与中部留白 */
    let recentLogs = Array.isArray(G.log) ? G.log.slice(-3).reverse() : [];
    if (recentLogs.length) {
      let recentNew = Math.max(0, (G.lc || 0) - (typeof seenLc === "number" ? seenLc : 0));
      p += `<div class="cd recent-log"><div class="recent-log-hd"><b>📜 近期动态</b><span class="tg" style="cursor:pointer" data-i="${act(() => openSub(16, 0))}">全部日志 ›</span></div>` +
        recentLogs.map(([t, c], idx) => `<p class="${c || ""}${idx < recentNew ? " nw" : ""}">${t}</p>`).join("") +
        `</div>`;
    }

    let isAscReady = G.lv === 35 && !G.ascended;
    let atSky = typeof SKY === "function" && G.loc === SKY();
    let btLbl = isAscReady
      ? (atSky ? "★ 飞升仙界(踏飞升台)" : "★ 飞升仙界(须赴" + SKY() + ")")
      : G.ascended && G.lv >= 47
        ? "★ 证道永恒"
        : (RT() >= 6 ? "渡劫冲关" : `冲击瓶颈(${Math.round((typeof calcBtProb === "function" ? calcBtProb() : 0.7) * 100)}%)`);
    let btDis = G.lv % 4 !== 3 || G.x < NEED() || (isAscReady && !atSky);
    let pathDailyMap = {
      "剑修": ["⚔ 磨剑养意（剑修日常·每月1次）", () => { dg = null; if (G._pathDailyM === G.m) return L("本月已磨过剑意，切忌操之过急。", "mu"), ui(); G._pathDailyM = G.m; gx(Math.floor(NEED() * 0.06)); L("【剑修·磨剑】你擦拭剑锋引气入剑，剑意微鸣，修为略进！", "g"); ui(); }],
      "法修": ["✨ 吐纳五行（法修日常·每月1次）", () => { dg = null; if (G._pathDailyM === G.m) return L("本月已吐纳过五行灵机。", "mu"), ui(); G._pathDailyM = G.m; G.mp = MP(); gx(Math.floor(NEED() * 0.06)); L("【法修·吐纳】五行灵气入体，灵力充盈圆满！", "g"); ui(); }],
      "体修": ["🛡 锻骨淬体（体修日常·每月1次）", () => { dg = null; if (G._pathDailyM === G.m) return L("本月已淬体完毕，筋骨尚需温养。", "mu"), ui(); G._pathDailyM = G.m; G.hp = HP(); G.s.根骨 += (ch(0.25) ? 1 : 0); L("【体修·淬体】气血奔涌如雷，肉身愈发强韧！", "g"); ui(); }],
      "丹修": ["🔥 温炉养丹（丹修日常·每月1次）", () => { dg = null; if (G._pathDailyM === G.m) return L("本月已温养过丹炉。", "mu"), ui(); G._pathDailyM = G.m; add("h:" + Math.min(8, RT()), 1); L("【丹修·温炉】炉火纯青，顺手凝出一株" + HB[Math.min(8, RT())] + "！", "g"); ui(); }],
      "阵修": ["☯ 推演阵图（阵修日常·每月1次）", () => { dg = null; if (G._pathDailyM === G.m) return L("本月已推演过阵图。", "mu"), ui(); G._pathDailyM = G.m; G.s.悟性 += (ch(0.25) ? 1 : 0); gx(Math.floor(NEED() * 0.05)); L("【阵修·演阵】布子推演天地阵纹，道心与悟性皆有精进！", "g"); ui(); }],
      "魔修": ["🩸 祭炼魔元（魔修日常·每月1次）", () => { dg = null; if (G._pathDailyM === G.m) return L("本月已祭炼过魔元。", "mu"), ui(); G._pathDailyM = G.m; G.rp.魔道 += 2; gx(Math.floor(NEED() * 0.08)); L("【魔修·祭炼】吞吐煞气凝炼魔元，修为大进！", "r"); ui(); }],
      "佛修": ["🙏 诵经净心（佛修日常·每月1次）", () => { dg = null; if (G._pathDailyM === G.m) return L("本月已诵经净心。", "mu"), ui(); G._pathDailyM = G.m; G.s.道心 += 1; G.rp.佛门 += 2; L("【佛修·诵经】禅心澄明，道心+1、佛门声望+2！", "g"); ui(); }]
    };
    let cultMenu = [
      ["打坐修炼（1月）", () => { dg = null; cult(1); }],
      ["闭关一年（12月）", () => { dg = null; cult(12); }],
      ["闭关十年（120月）", () => { dg = null; cult(120); }],
      ["★ 闭关至瓶颈", () => { dg = null; cultBottleneck(); }, G.lv % 4 === 3 && G.x >= NEED()],
      ...(pathDailyMap[G.path] ? [pathDailyMap[G.path]] : []),
      [(typeof curPhase === "function" && curPhase() === "深夜" ? "☀ 迎晨转昼" : "🌙 静候入夜"), () => { dg = null; if (typeof toggleDayNight === "function") toggleDayNight(); }]
    ];
    if (typeof swordFlightInfo === "function" && swordFlightInfo().canFly && typeof flyExplore === "function") {
      cultMenu.push(["⚔ 御剑凌空巡游", () => { dg = null; flyExplore(); }]);
    }
    cultMenu.push(["返回", () => 0]);

    let townMenu = [];
    weHere.forEach((evObj) => {
      if (evObj.stage === 2 && !(G.weClaimed && G.weClaimed[evObj.id])) {
        let tpl = typeof WORLD_EVENT_TPLS !== "undefined" && WORLD_EVENT_TPLS.find((t) => t.k === evObj.k);
        if (tpl && tpl.action) townMenu.push(["★ " + tpl.action, () => { dg = null; engageWorldEvent(evObj.id); }]);
      }
    });
    if (l.shop) townMenu.push(["坊市采购", () => { dg = null; shop = 1; sec = 1; stier = Math.min(l.shop, RT()); ui(); return 0; }]);
    if (l.inn) townMenu.push(["醉仙酒楼", () => { inn(); return "KEEP"; }]);
    if (l.bd) townMenu.push([G.bty ? "悬赏进行中" : "揭悬赏榜", () => { bd(); return "KEEP"; }]);
    if (l.arena) townMenu.push(["演武场", () => { dg = null; tab = 4; ui(); return 0; }]);
    if (!l.sect && l.lv >= 2) {
      let tpl = l.lv >= 20 ? "legacy" : l.lv >= 10 ? "ruin" : "normal";
      let tplN = DGN_TEMPLATES[tpl] ? (DGN_TEMPLATES[tpl].name || DGN_TEMPLATES[tpl].n) : "古修秘境";
      townMenu.push([dgnDone ? "秘境已探(今年)" : "探索秘境·" + tplN, () => { dg = null; dgnStart(tpl); return 0; }, dgnDone]);
    }
    let bs = l.mon && l.mon.find((x) => x[2]);
    if (bs) {
      let done = G.bc && G.bc[G.loc] === YR();
      let bName = bs[0].replace("★", ""), diff = bs[1] - G.lv;
      let warn = diff >= 6 ? "⚠必死·" : diff >= 4 ? "⚠凶险·" : "";
      townMenu.push([done ? "首领已伏(今年)" : warn + "挑战首领：" + bName, () => {
        if (diff >= 4 && !confirm(`首领【${bName}】（约${R[Math.min(11, bs[1] >> 2)]}）远高于你当前境界，贸然挑战极易陨落！确定继续？`)) return "KEEP";
        dg = null; fight(bName, bs[1], "n", 1.15, 1, 0, "rb"); return 0;
      }, done]);
    }
    let ns_ = NL(G.loc);
    if (ns_.length) townMenu.push([`城中人物(${ns_.length})`, () => { let r = cityN(); if (r) { dg = r; ui(); return "KEEP"; } return 0; }]);
    if (G.df) townMenu.push([G.df.loc === G.loc ? "进入洞府" : "洞府(" + G.df.loc + ")", () => { dg = null; tab = 12; ui(); }]);
    else if (!l.sect) townMenu.push(["开辟洞府(" + fm(dfCost()) + ")", () => {
      let c = dfCost();
      if (G.g < c) return L("开辟洞府需灵石" + fm(c) + "。", "r"), ui();
      G.g -= c;
      if (typeof recordEcon === "function") recordEcon("out", "开辟洞府", c);
      G.df = { loc: G.loc, lv: 1, y: -1, jl: 0 };
      L("你于" + G.loc + "辟出洞府！", "g");
      addBio("开辟洞府", `在${G.loc}开辟洞府，作为立足修仙界之基。`);
      dg = null; ui();
    }]);
    if (l.sect) townMenu.push(["宗门大殿", () => { dg = null; tab = 7; ui(); }]);
    if (G.loc === "天机城" || G.loc === "天都城") townMenu.push(["九重天榜", () => { dg = null; tab = 15; ui(); }]);
    if (G.loc === "青云宗" || G.loc === "天都城") townMenu.push(["镇妖塔", () => { dg = null; tab = 14; ui(); }]);
    townMenu.push(["返回", () => 0]);

    let a = [
      ["打坐修炼", () => cult(1)],
      [btLbl, bt, btDis, btDis ? null : { cls: "btn-primary btn-pulse" }],
      ...(isAscReady && !atSky ? [[`前往${SKY()}（飞升台）`, () => go(SKY())]] : []),
      (W.JT21 && JT21.autoAdvN() > 1
        ? [`连续历练×${JT21.autoAdvN()}`, () => JT21.autoAdvRun(), false, { cls: "btn-primary" }]
        : ["历练探索", adv, false, { cls: "btn-primary" }]),
      ["采药", () => gather(1)],
      ["采矿", () => gather(0)],
      ["疗伤", () => { if (mon(0.3)) return; G.hp = HP(); G.mp = MP(); L("调息疗伤，气血灵力恢复。", "g"); ui(); }, G.hp >= HP() && G.mp >= MP(), G.hp < HP() * 0.35 ? { cls: "btn-urgent" } : null],
      ["修炼 ▸", () => {
        /* 手机端以主视区卡片列表展示修炼方式，避免中空底挤 */
        let descMap = {
          "打坐修炼（1月）": "吐纳灵气稳步增长修为，顺带回复状态",
          "闭关一年（12月）": "连续潜修十二月，适合快速累积境界修为",
          "闭关十年（120月）": "深度闭关十年（注意寿元余量）",
          "★ 闭关至瓶颈": "自动潜修至当前大境界圆满瓶颈，中途遇重大事件会暂停"
        };
        let rate = typeof calcMonthlyExp === "function" ? calcMonthlyExp() : null;
        let rateLine = rate ? `<br><small class="g">当前月修为：约 <b>${rate.perMonth.toFixed(1)}</b> 点/月${rate.estNext > 0 ? `（预计约 ${rate.estNext} 月达下一重）` : "（已满，可冲击瓶颈）"}<br><span class="mu">倍率拆解：${rate.detail}</span></small>` : "";
        let node = nd(`<b>修炼与闭关</b><br><small>当前修为 ${fm(G.x)}/${fm(NEED())}（${rn()} · 寿元 ${age}/${life}岁）</small>${rateLine}`, null, [["返回", () => 0]]);
        node.cards = cultMenu.slice(0, -1).map(([t, f, d]) => ({
          title: t,
          desc: descMap[t] || (t.includes("日常") ? "本流派专属月度修行，每月可领一次" : t.includes("入夜") || t.includes("转昼") ? "切换昼夜时辰，部分奇遇与人物仅在夜间现身" : "凌空御剑巡游九州，触发空中奇遇"),
          dis: !!d,
          fn: () => { f(); return "KEEP"; }
        }));
        dg = node;
        ui();
      }],
      [`城镇/设施(${townMenu.length - 1}) ▸`, () => {
        /* 手机端以主视区卡片列表展示城镇设施与功能说明 */
        let facDesc = (t) => {
          if (t.includes("坊市")) return "买卖丹药、法器、灵草矿材与丹方铸谱";
          if (t.includes("酒楼")) return "小酌休整，向掌柜或茶客打听江湖传闻";
          if (t.includes("悬赏")) return "接取通缉妖魔与劫修悬赏，赚取丰厚灵石";
          if (t.includes("演武")) return "淬体观神与演练功法（演武场享额外效率加成）";
          if (t.includes("秘境")) return "进入多分支古修秘境，探寻宝箱与传承";
          if (t.includes("首领")) return "挑战盘踞此地的强敌首领，赢取高阶战利品";
          if (t.includes("城中人物")) return "拜访城中修士与红颜，闲聊赠礼、论道或接取委托";
          if (t.includes("洞府")) return "闭关加成、扩建功能房、种植灵田与培育灵兽";
          if (t.includes("宗门")) return "领取宗门俸禄、晋升职阶、藏经阁兑换秘籍";
          if (t.includes("天榜")) return "挑战各境界天骄争锋，前十享年度灵石赐赏";
          if (t.includes("镇妖塔")) return "勇闯百层妖塔，磨砺战力赢取层数奖励";
          return "参与此地风云事件或特殊历练";
        };
        let node = nd(`<b>${G.loc} · 城镇与历练设施</b><br><small>点选下方设施前往办理或历练。</small>`, null, [["返回", () => 0]]);
        node.cards = townMenu.slice(0, -1).map(([t, f, d]) => ({
          title: t,
          desc: facDesc(t),
          dis: !!d,
          fn: f
        }));
        dg = node;
        ui();
      }],
      /* 第九键补齐 3×3 手机对称操作栅格：优先一键直达城中人物，减少一次二级跳转 */
      ...(ns_.length
        ? [[`城中人物(${ns_.length})`, () => { let r = cityN(); if (r) { dg = r; ui(); } }]]
        : l.sect
          ? [["宗门大殿", () => openSub(7, 0)]]
          : l.shop
            ? [["坊市采购", () => { shop = 1; sec = 1; stier = Math.min(l.shop, RT()); ui(); }]]
            : [["红颜情缘", () => openSub(13, 0)]])
    ];
    if (l.endSky && G.ascended && G.lv >= 47) a.unshift(["★ 证道永恒·圆满飞仙", () => die("你于九重仙界混沌仙台证得混元金仙永恒大道，功德圆满，泽被万世！", 1)]);

    return [p, a];
  };

  
  /* 日志标签按内容细分，避免将天下大势或警示误标为机缘收获 */
  function logBadge(t, c) {
    if (/【天下大势|【天地异象|【天下风云|【节令】/.test(t)) return "【天下风云】";
    if (c === "r" || /遭遇|战败|重伤|受损|损失|失败|扣/.test(t)) return "【险恶/战报】";
    if (/【深度闭关】|突破|闭关|打坐|修为/.test(t)) return "【修行感悟】";
    if (c === "g") return "【机缘/收获】";
    return "【见闻/对话】";
  }

  W.actionLogUI = function () {
    let logs = Array.isArray(G.log) ? G.log.slice().reverse() : [];
    let p = `<div class="cd"><b>📜 修途见闻与行动纪事</b><br><small>记录你在修仙途中的打坐闭关、采药挖矿、人物交游、红颜情缘、炼丹炼器与斗法切磋详情。</small></div>` +
      `<div>${logs.map(([t, c]) => `<div class="row" style="display:block;padding:9px 12px;margin-bottom:6px;cursor:default"><small class="mu">${logBadge(t, c)}</small><div style="margin-top:3px;line-height:1.6">${t}</div></div>`).join("") || "<div class='row'><small>暂无行动反馈与对话记录</small></div>"}</div>`;
    let a = [
      ["清空日志", () => { if (confirm("确定清空所有行动日志？")) { G.log = []; ui(); } }],
      ["返回", () => goBack()]
    ];
    return [p, a];
  };

W.bioUI = function () {
    let list = Array.isArray(G.bio) ? G.bio.slice().reverse() : [];
    let tl = G.reincTalent && typeof REINC_TALENTS !== "undefined" && REINC_TALENTS[G.reincTalent] ? ` · 轮回天赋：${G.reincTalent}` : "";
    let cl = G.clanLegacy ? ` · 道统家族：${G.clanLegacy}` : "";
    let p = `<div class="cd"><b>${G.n} · 修仙传记</b><br><small>境界：${rn()} · 流派：${G.path || "散修"} · 斩敌：${G.k || 0} · 轮回：${lg()}世${tl}${cl}</small></div>` +
      (list.length
        ? list.map((b) => `<div class="bio-item"><b>${b.age != null ? b.age : 18 + b.y}岁</b> · ${b.t}${b.d ? "<br><small class='mu'>" + b.d + "</small>" : ""}</div>`).join("")
        : `<div class="cd"><small>道途伊始，尚无生平传记。</small></div>`);
    return [p, [["返回", () => goBack()]]];
  };
})(window);
