/* ==== js/ui/map.js ==== */
/**
 * @file map.js
 * @description 九州出行地图、镇妖塔与九重天榜界面
 */
(function (W) {
  "use strict";

  /* ---------- 九州与仙界出行 (tab == 11) ---------- */
  W.travelUI = function () {
    let fl = typeof swordFlightInfo === "function" ? swordFlightInfo() : { canFly: false, speedBon: 0, name: "无" };
    let myR = RT();
    if (W._selZone == null) W._selZone = LC().z;
    let head = `<div class="cd"><b>九州与九霄星图</b><br><small>当前：${G.loc}（${Z[LC().z][0]}） · 御剑：${fl.canFly ? `<b class="g">${fl.name}（提速${fl.speedBon}月）</b>` : "徒步御风"}</small></div>`;
    /* 3×3 对称九州九霄方位图（修正旧 4×4 步长遗漏「海外」大区的问题并节省手机纵向空间） */
    let layoutZones = [6, 4, 7, 3, 0, 1, -1, 2, 5]; // 上古/北域/仙界 | 西域/中州/东域 | 空/南域/海外
    let gridCells = layoutZones.map((zi) => {
      if (zi < 0 || !Z[zi]) return `<div class="room-cell" style="opacity:.15">·</div>`;
      let isCurZ = LC().z === zi, isSelZ = W._selZone === zi;
      return `<div class="room-cell${isSelZ ? " cur" : isCurZ ? " done" : ""}" style="cursor:pointer;min-height:42px;display:flex;align-items:center;justify-content:center;font-size:13px" data-i="${act(() => { W._selZone = zi; ui(); })}">${Z[zi][0]}${isCurZ ? "📍" : ""}</div>`;
    }).join("");
    let mapGrid = `<div class="sub">点击大区切换视图</div><div class="room-grid" style="grid-template-columns:repeat(3,1fr);gap:5px">${gridCells}</div>`;
    let unlockedRows = [], lockedRows = [], recCands = [];
    Z.forEach((z, i) => {
      let ls = Object.entries(L_).filter(([, v]) => v.z === i);
      ls.forEach(([k, v]) => {
        let needAsc = !!v.immortal && !G.ascended;
        let needFly = !!v.skyMap && (!fl.canFly || myR < 1);
        let locR = Math.min(11, v.lv >> 2);
        let lock = needAsc || needFly || myR < Math.max(0, locR - 2);
        let n = travelMonths(G.loc, k);
        let lm = typeof curLocMod === "function" ? curLocMod(k) : null;
        let isSameR = !lock && !v.sect && k !== G.loc && locR === myR;
        let isNearR = !lock && !v.sect && k !== G.loc && Math.abs(locR - myR) <= 1;
        /* 拼接地点特性标签，帮助玩家一眼区分坊市/演武/秘境/灵脉 */
        let feats = [];
        if (v.shop) feats.push("坊市");
        if (v.arena) feats.push("演武");
        if (!v.sect && v.lv >= 2) feats.push("秘境");
        if (v.mon && v.mon.some((x) => x[2])) feats.push("首领");
        if (v.m && v.m >= 1.2) feats.push(`灵脉×${v.m}`);
        let featTxt = feats.length ? ` · ${feats.slice(0, 3).join("/")}` : "";
        let overWarn = !lock && locR > myR ? ` <span class="r">⚠越阶</span>` : "";
        let rowHtml = `<div class="row${k === G.loc ? " sel" : ""}${lock ? " dis" : ""}" ${k === G.loc || lock ? "" : `data-i="${act(() => go(k))}"`}>` +
          `<b>${isSameR ? "⭐" : ""}${k}${v.shop ? "·城" : ""}${v.sect ? "·宗" : ""}${v.immortal ? "·仙" : ""}${v.skyMap ? "·霄" : ""}</b>` +
          `<small>${needAsc ? "🔒需飞升仙界" : needFly ? "🔒需筑基期且装备飞剑御空" : lock ? "🔒需" + R[Math.max(0, locR - 2)] : "强敌约" + R[locR] + "境"}${overWarn}${featTxt}${G.df && G.df.loc === k ? "·洞府" : ""}${lm ? "·" + lm.n : ""}</small>` +
          `<i>${k === G.loc ? "此地" : n === 0 ? "瞬息" : n + "月"}</i></div>`;
        if (i === W._selZone) {
          if (lock) lockedRows.push(rowHtml);
          else unlockedRows.push(rowHtml);
        }
        if (isNearR) {
          /* 同阶优先级最高，其次低一阶，最后才补充高一阶（避免炼气期全是筑基推荐） */
          let prio = locR === myR ? 0 : locR < myR ? 1 : 2;
          recCands.push({ prio, dist: n, html: rowHtml });
        }
      });
    });
    let recRows = recCands.sort((a, b) => a.prio - b.prio || a.dist - b.dist).slice(0, 3).map((x) => x.html);
    let recBlock = recRows.length ? `<div class="sub">⭐ 推荐历练地（优先同境）</div>` + recRows.join("") : "";
    let selZoneBlock = `<div class="sub">${Z[W._selZone][0]} · 可前往地点</div>` + (unlockedRows.join("") || `<div class="row"><small>本大区暂无已解锁地点</small></div>`);
    let lockBlock = lockedRows.length ? `<details style="margin-top:8px"><summary class="sub" style="cursor:pointer">🔒 本区未解锁地点（${lockedRows.length}处，点击展开）</summary>${lockedRows.join("")}</details>` : "";
    let p = head + mapGrid + recBlock + selZoneBlock + lockBlock;
    let a = [];
    if (fl.canFly && typeof flyExplore === "function") a.push(["⚔ 御剑凌空巡游", flyExplore]);
    a.push(["返回", () => { tab = 0; ui(); }]);
    return [p, a];
  };

  /* ---------- 镇妖塔 (tab == 14) ---------- */
  W.towerUI = function () {
    let tw = (W.FLAVOR && W.FLAVOR.tower) || {}, clr = G.tw || 0, fl = Math.min(100, clr + 1);
    let si = Math.floor((fl - 1) / 10) * 10 + 1, sk = si + "-" + (si + 9), seg = tw[sk] || {};
    let elv = Math.min(35, Math.floor((fl - 1) * 35 / 99)), isB = fl % 10 === 0, isE = !isB && fl % 5 === 0;
    let boss = seg.boss || { name: "镇守妖王", title: "妖塔使", lines: [] };
    let descs = Array.isArray(seg.desc) ? seg.desc : [];
    let dsc_ = descs[(fl - 1) % descs.length] || "黑石高塔直入云霄，塔内妖气翻涌。";
    let twb = Math.floor(clr / 10) * 2;
    let nextTxt = clr >= 100
      ? "百层妖氛已靖，四海共仰！"
      : `第 ${fl} 层：${isB ? boss.name + "（" + boss.title + "）" : isE ? "精英守卫" : "镇守妖灵"} · 约${R[Math.min(8, elv >> 2)] + S[elv % 4]}`;
    let bLine = isB && Array.isArray(boss.lines) && boss.lines.length
      ? `<div class="mu" style="margin-top:4px">“${boss.lines[(fl / 10 - 1) % boss.lines.length]}”</div>`
      : "";

    let p = `<div class="cd"><b>镇妖塔</b> <small>已通关 ${clr}/100 层 · 塔威：气血与攻击 +${twb}%</small>${bar(clr, 100, "#9a3324")}<small>每通关十层，永久提升 2% 气血与攻击；塔内战败无性命之忧。</small></div>` +
      `<div class="cd"><b>第 ${sk} 层 · ${boss.name}（${boss.title}）</b><br><small>${dsc_}</small>${bLine}<div style="margin-top:5px"><b class="ac">${nextTxt}</b></div></div>` +
      `<div class="sub">妖塔十境录（点击已破段可再战妖王）</div>` +
      Array.from({ length: 10 }, (_, i) => {
        let f1 = i * 10 + 1, f2 = f1 + 9, k = f1 + "-" + f2, sg = tw[k] || {}, bs = sg.boss || {};
        let un = clr >= f1 - 1, dn = clr >= f2, elvB = Math.min(35, Math.floor((f2 - 1) * 35 / 99));
        return `<div class="row${un ? "" : " dis"}${!dn && un ? " sel" : ""}" ${un ? `data-i="${act(() => fight(bs.name || ("第" + f2 + "层妖王"), elvB, "n", 1.15, 1, 0, "tw:" + f2))}"` : ""}><b>${k}层 · ${bs.name || "妖王"}</b><small>${bs.title || ""}</small><i>${dn ? "✓ 再战" : un ? "▸ 可闯" : "🔒未启"}</i></div>`;
      }).join("");

    let a = [];
    if (clr < 100) {
      let foeLvTxt = R[Math.min(8, elv >> 2)] + S[elv % 4];
      a.push([
        "⚔ 挑战第" + fl + "层" + (isB ? "·妖王" : isE ? "·精英" : ""),
        () => fight(isB ? boss.name : "第" + fl + "层镇守妖灵", elv, "n", isB ? 1.15 : isE ? 1.05 : 0.95, isB ? 1 : 0, 0, "tw:" + fl, isE ? { el: elAf() } : 0),
        false,
        { cls: "btn-primary", sub: `约${foeLvTxt} · 战败无损` }
      ]);
      if (!isB && G.lv >= elv + 4) {
        let tgt = si + 8;
        if (tgt > clr) {
          a.push(["扫荡至" + (si + 9) + "层前", () => {
            let n = tgt - clr, t = Math.min(8, elv >> 2), g = Math.floor((12 + clr * 3) * 1.45 ** t * n);
            G.tw = tgt;
            G.g += g;
            L(`【镇妖塔】你修为大成，连破第${clr + 1}~${tgt}层，得灵石${fm(g)}。`, "g");
            ui();
          }, false, { sub: `速通 +${tgt - clr}层` }]);
        }
      }
    }
    /* 移除与底栏「行动」重复的「回行动」，保留单一「返回」让主 CTA 更突出 */
    a.push(["返回", () => goBack()]);
    return [p, a];
  };

  /* ---------- 九重天榜 (tab == 15) ---------- */
  let tbRealm = -1, tbOnlyUnbeaten = 0;

  W.ensureTianbang = function () {
    if (!G) return;
    if (!G.tbr || !Array.isArray(G.tbr) || G.tbr.length !== 9) {
      G.tbr = [];
      for (let r = 0; r < 9; r++) {
        let arr = [];
        for (let i = 0; i < 20; i++) {
          let seed = (r * 31 + i * 17 + 3) % TB_SUR.length, seed2 = (r * 19 + i * 23 + 7) % TB_NAM.length;
          arr.push({
            id: `r${r}_${i}`,
            name: TB_SUR[seed] + TB_NAM[seed2] + (i === 0 ? "·绝尘" : ""),
            realm: r,
            lv: Math.min(35, r * 4 + (3 - Math.min(3, Math.floor(i / 5)))),
            origin: TB_ORG[(r + i) % TB_ORG.length],
            comment: TB_CMT[(r * 3 + i) % TB_CMT.length],
            power: 1000 - i * 35 + rnd(20),
            beaten: 0
          });
        }
        arr.sort((a, b) => b.power - a.power);
        G.tbr.push(arr);
      }
      G.tby = YR();
    }
  };

  W.tickTianbangYear = function () {
    if (!G) return;
    ensureTianbang();
    let y = YR();
    if (G.tby === y) return;
    G.tby = y;
    let curR = Math.min(8, RT()), arr = G.tbr[curR];
    let myWins = arr.filter((x) => x.beaten).length;
    let myRank = Math.max(1, 21 - myWins);
    if (myRank <= 10) {
      let rwG = Math.floor((12 - myRank) * 120 * 1.8 ** curR);
      let rwSc = G.f.sect ? (12 - myRank) * 15 : 0;
      G.g += rwG;
      if (rwSc) { G.sc += rwSc; G.st += rwSc; }
      L(`【天榜年度赐赏】天机阁重排天下榜单！你在【${R[curR]}榜】位列第 ${myRank} 名，获天机阁赐下灵石 ${fm(rwG)}${rwSc ? `、宗门贡献 +${rwSc}` : ""}！`, "g");
    }
    G.tbr.forEach((list) => {
      list.forEach((x) => { x.power += rnd(61) - 30; });
      list.sort((a, b) => b.power - a.power);
    });
  };

  W.tianbangUI = function () {
    ensureTianbang();
    if (tbRealm < 0 || tbRealm > 8) tbRealm = Math.min(8, RT());
    let list = G.tbr[tbRealm] || [];
    let beaten = list.filter((x) => x.beaten).length;
    let myRank = Math.max(1, 21 - beaten);
    let rows = list.map((x, idx) => ({ x, idx })).filter(({ x }) => !tbOnlyUnbeaten || !x.beaten);
    let rwPreview = myRank <= 10 ? `灵石 ${fm(Math.floor((12 - myRank) * 120 * 1.8 ** tbRealm))}/年` : "前十名每年享灵石赐赏";

    let segs = `<div class="seg">${R.slice(0, 9).map((rn_, i) => `<span class="${i === tbRealm ? "on" : ""}" data-i="${act(() => { tbRealm = i; ui(); })}">${rn_}榜</span>`).join("")}</div>`;
    let p = segs + `<div class="cd"><b>九天玄黄·${R[tbRealm]}天榜</b> <small>本境共20席 · 已败 ${beaten}/20 人 · 你暂列第 <b>${myRank}</b> 位</small><br><small>每年天机阁重排榜单，本境前十名每年可领丰厚灵石赐赏（当前预期：${rwPreview}）。</small></div>` +
      (rows.map(({ x, idx }) => `<div class="row${x.beaten ? " sel" : ""}" data-i="${act(() => {
        dg = nd(`<b>${R[tbRealm]}榜 第 ${idx + 1} 位 · ${x.name}</b><br><small>修为：${R[x.realm]}${S[x.lv % 4]} · 出身：${x.origin} · ${x.beaten ? "曾败于你手" : "尚未交锋"}</small><div class="npc-quote" style="margin-top:8px">${x.comment}</div>`, null, [
          ["⚔ 发起天榜挑战", () => { fight(x.name, x.lv, "n", 1 + (20 - idx) * 0.012, idx < 3 ? 1 : 0, 0, `tb2:${tbRealm}:${x.id}`, { sp: 1 }); return 0; }, false, { cls: "btn-primary" }],
          ["返回", () => 0]
        ]);
        ui();
      })}"><b>第${idx + 1} · ${x.name}</b><small>${R[x.realm]}${S[x.lv % 4]} · ${x.origin}</small><i>${x.beaten ? "✓已胜" : "挑战 ›"}</i></div>`).join("") || `<div class="row"><small>本榜天骄已全部被你击败！</small></div>`);

    /* 找到当前境界榜最容易攻克的下一位未击败天骄，提供一键主 CTA 冲榜入口 */
    let nextIdx = -1;
    for (let i = list.length - 1; i >= 0; i--) { if (!list[i].beaten) { nextIdx = i; break; } }
    let a = [];
    if (nextIdx >= 0) {
      let nx = list[nextIdx];
      a.push([
        `⚔ 挑战第${nextIdx + 1}位`,
        () => { fight(nx.name, nx.lv, "n", 1 + (20 - nextIdx) * 0.012, nextIdx < 3 ? 1 : 0, 0, `tb2:${tbRealm}:${nx.id}`, { sp: 1 }); },
        false,
        { cls: "btn-primary", sub: `${nx.name} · ${R[nx.realm]}${S[nx.lv % 4]}` }
      ]);
    }
    a.push(
      [tbOnlyUnbeaten ? "显示全部20席" : "仅看未击败", () => { tbOnlyUnbeaten = !tbOnlyUnbeaten; ui(); }],
      ["一键扫荡低阶榜", () => {
        if (tbRealm >= RT()) return L("只能碾压扫荡低于自身大境界的榜单。", "r"), ui();
        let cnt = 0, totG = 0;
        list.forEach((x) => { if (!x.beaten) { x.beaten = 1; cnt++; totG += Math.floor((30 + x.lv * 10) * 1.4 ** tbRealm); } });
        if (!cnt) return L("该境界榜单已全部征服。", "mu"), ui();
        G.g += totG;
        G.rp.正道 += cnt;
        L(`【横扫天榜】你以${rn()}之姿横扫【${R[tbRealm]}榜】余下 ${cnt} 位天骄，得灵石 ${fm(totG)}、正道声望 +${cnt}！`, "g");
        ui();
      }, tbRealm >= RT()],
      ["返回", () => goBack()]
    );
    return [p, a];
  };
})(window);
