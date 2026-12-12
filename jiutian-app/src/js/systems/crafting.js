/* ==== js/systems/crafting.js ==== */
/**
 * @file crafting.js
 * @description 炼丹与丹方、锻造与铸谱、淬炼重铸灵珠镶嵌、坊市动态库存与商会委托、阵法与洞府系统
 */
(function (W) {
  "use strict";

  /* ---------- 法器装备与丹药服用 ---------- */
  W.eqp = function (i) {
    let g = G.gear.splice(i, 1)[0];
    if (!g) return;
    let o = G.eq[g.s];
    G.eq[g.s] = g;
    if (o) G.gear.push(o);
    L("装备【" + g.n + "】。", "g");
    G.hp = Math.min(HP(), G.hp);
    ui();
  };

  W.use = function (k, n = 1) {
    let used = 0;
    let eqPill = setBon("pill") + (typeof titleB === "function" ? titleB("pill") : 0) + (Object.values(G.eq || {}).some((g) => g && g.u != null && ART[g.u] && ART[g.u].proc === "alchemy") ? 0.15 : 0);
    for (let i = 0; i < n && (G.inv[k] || 0) > 0; i++) {
      let [, b, c] = k.split(":");
      c = +c;
      dec(k);
      used++;
      if (b === "回春") G.hp = Math.min(HP(), G.hp + HP() * 0.5 * (1 + eqPill));
      else if (b === "培元") {
        let pMul = (pathB("pillExp") || 1) * (1 + eqPill);
        gx(NEEDL(4 * c + 2) * 0.15 * pMul);
      } else if (b === "聚灵") G.mp = MP();
      else if (b === "淬体") G.tb += 20 * (c + 1);
      else if (b === "凝神") G.sn += 20 * (c + 1);
      else if (b === "悟道" && ch(0.3 + c * 0.08)) {
        G.s.悟性++;
        L("悟道丹药力化开，悟性+1！", "g");
      } else if (b === "清心") {
        G.s.道心++;
        G.hp = Math.min(HP(), G.hp + HP() * 0.2 * (1 + eqPill));
      } else if (b === "延寿") {
        G.lb += 5 + c * 5;
        L("延寿丹药力流转，寿元+" + (5 + c * 5) + "年。", "g");
      }
    }
    if (used) L("服用" + nm(k) + (used > 1 ? "×" + used : "") + "。", "g");
    ui();
  };

  /* ---------- 工坊：淬炼 / 重铸 / 灵珠镶嵌 / 祭炼 / 炼丹 / 锻造 ---------- */
  W.enhC = (g) => Math.floor(20 * 1.9 ** Math.min(8, g.t) * (1 + (g.e || 0) * 0.5));
  W.enhMx = () => 3 + SL(G.fx);
  W.enhP = (g) => Math.max(0.15, 0.92 - 0.07 * (g.e || 0) + (G.loc === "天工城" ? 0.05 : 0) + ((G.df && G.df.rooms && G.df.rooms.forge) || 0) * 0.02 + (typeof titleB === "function" ? titleB("forge") : 0));

  W.enhRun = function (g, n, tgt) {
    let t = Math.min(8, g.t), ok = 0, fl = 0, mo = 0, why = "";
    for (let i = 0; i < n; i++) {
      if (tgt != null && (g.e || 0) >= tgt) { why = "已达目标"; break; }
      if ((g.e || 0) >= enhMx()) { why = "已达淬炼上限+" + enhMx(); break; }
      let c = enhC(g);
      if ((G.inv["o:" + t] || 0) < 2) { why = OR[t] + "不足"; break; }
      if (G.g < c) { why = "灵石不足"; break; }
      dec("o:" + t, 2);
      G.g -= c;
      recordEcon("out", "法器淬炼", c);
      G.fx += 2;
      mo++;
      if (mon(0.1)) return 1;
      if (ch(enhP(g))) { g.e = (g.e || 0) + 1; rv(g); ok++; }
      else fl++;
    }
    G.wlast = { k: "e", n, tgt };
    if (!(ok + fl)) {
      L("【淬炼】" + g.n + "未能淬炼：" + (why || "条件不足") + "。", "r");
      notifyResult("淬炼未能开始", why || "淬炼条件不足，请检查材料与灵石。", "bad", ["本次未消耗材料"]);
      return ui();
    }
    L("【淬炼】" + g.n + "：共" + (ok + fl) + "次，成功" + ok + "、失败" + fl + "，现为+" + (g.e || 0) + "，耗时" + mo + "月" + (why ? "（停止：" + why + "）" : "") + "。", ok ? "g" : "r");
    notifyResult(ok ? "淬炼完成" : "淬炼未成功", g.n + " 当前强化等级 +" + (g.e || 0) + "。", ok ? "good" : "bad", ["尝试 " + (ok + fl) + " 次", "成功 " + ok + " 次", "失败 " + fl + " 次", "耗时 " + mo + " 个月"].concat(why ? ["停止原因：" + why] : []));
    G.hp = Math.min(HP(), G.hp);
    ui();
  };

  /* 词条重铸：不毁装备，重随副词条与普通宝器套装 */
  W.reforgeRun = function (g) {
    let t = Math.min(8, g.t);
    let c = Math.floor(35 * 1.8 ** t);
    if ((G.inv["o:" + t] || 0) < 2) return L("重铸需" + OR[t] + "×2。", "r"), ui();
    if (G.g < c) return L("灵石不足（需" + fm(c) + "）。", "r"), ui();
    dec("o:" + t, 2);
    G.g -= c;
    recordEcon("out", "词条重铸", c);
    G.fx += 3;
    let qForAf = g.u != null ? 2 : Math.max(1, g.q);
    g.af = rollAffixes(qForAf);
    if (g.u == null && g.q >= 2 && typeof GEAR_SETS !== "undefined") {
      let oldSet = g.set;
      g.set = pick(Object.keys(GEAR_SETS));
      g.n = oldSet ? g.n.replace("【" + oldSet + "】", "【" + g.set + "】") : "【" + g.set + "】" + g.n;
    }
    L("【重铸】你重炼【" + g.n + "】符文阵纹，获得词条：" + g.af.map((x) => (TRN[x.k] || x.k) + "+" + Math.round(x.v * 100) + "%").join("、") + "！", "g");
    G.hp = Math.min(HP(), G.hp);
    ui();
  };

  /* 灵珠镶嵌 */
  W.inlayRun = function (g, gemKey) {
    let gem = typeof GEMS !== "undefined" && GEMS[gemKey];
    if (!gem) return;
    let t = Math.min(8, g.t), c = Math.floor(40 * 1.75 ** t);
    if ((G.inv["c:" + t] || 0) < 1) return L("镶嵌灵珠需" + NUM[t] + "阶妖丹×1作灵引。", "r"), ui();
    if (G.g < c) return L("灵石不足（需" + fm(c) + "）。", "r"), ui();
    dec("c:" + t, 1);
    G.g -= c;
    recordEcon("out", "灵珠镶嵌", c);
    g.gem = gemKey;
    L("【镶嵌】你将【" + gem.n + "】镶入" + g.n + "（" + gem.d + "）！", "g");
    G.hp = Math.min(HP(), G.hp);
    ui();
  };

  W.riteRun = function (g, n) {
    let t = Math.min(8, g.t), c = 0;
    for (let i = 0; i < n; i++) {
      if ((g.l || 0) >= 9 || !G.inv["c:" + t]) break;
      dec("c:" + t);
      c++;
      if (mon(0.1)) return 1;
      g.x = (g.x || 0) + 1;
      if (g.x >= 2 + (g.l || 0)) {
        g.x = 0;
        g.l = (g.l || 0) + 1;
        rv(g);
      }
    }
    G.wlast = { k: "r", n };
    L("【祭炼】" + g.n + "：耗" + NUM[t] + "阶妖丹×" + c + "，器灵Lv" + (g.l || 0) + "（" + (g.x || 0) + "/" + (2 + (g.l || 0)) + "）。", c ? "g" : "r");
    G.hp = Math.min(HP(), G.hp);
    ui();
  };

  /* 炼丹：支持丹方加成与炸炉副产物挽回 */
  W.alchRun = function (t, ty, n) {
    let ok = 0, fl = 0, byProd = 0;
    let hasRecipe = typeof RECIPES !== "undefined" && Array.isArray(G.recipes) && G.recipes.some((r) => RECIPES[r] && RECIPES[r].kind === "alch" && RECIPES[r].ty === ty);
    let recBon = hasRecipe ? 0.15 : 0;
    for (let i = 0; i < n && (G.inv["h:" + t] || 0) >= 3; i++) {
      let rq_ = Math.max(t, PT[ty]);
      if (SL(G.ax) < rq_) { L("炼丹术不足：需Lv" + rq_ + "。", "r"); break; }
      dec("h:" + t, 3);
      let sAlch = typeof sectAlchBon === "function" ? sectAlchBon() : 0;
      let cAlch = ((G.df && G.df.rooms && G.df.rooms.pill) || 0) * 0.03;
      let summerBon = typeof curSeason === "function" && curSeason() === "夏" ? 0.08 : 0;
      let p = 0.4 + G.s.悟性 / 80 + (G.r === "火灵根" ? 0.2 : 0) + (M().alc || 0) + TR("alc") + pathB("alc") + recBon + sAlch + cAlch + summerBon + SL(G.ax) * 0.03 + (G.loc === "药王谷" ? 0.1 : 0) - t * 0.04;
      if (ch(p)) {
        add("d:" + ty + ":" + t);
        G.ax += 4 + 3 * t;
        ok++;
      } else {
        /* 炸炉副产物：凝炼残余药力挽回低一阶灵草×1（保底青灵草×1） */
        let backTier = Math.max(0, t - 1);
        add("h:" + backTier, 1);
        G.ax += 2 + t;
        fl++;
        byProd++;
      }
      if (mon(0.1)) return 1;
    }
    G.wlast = { k: "a", t, ty, n };
    if (ok + fl) {
      let tip = byProd ? `（炸炉凝出残余药渣，挽回${HB[Math.max(0, t - 1)]}×${byProd}）` : "";
      L("【炼丹】" + HB[t] + "→" + ty + "丹：开炉" + (ok + fl) + "次，成丹" + ok + "枚、炸炉" + fl + "次" + tip + "。", ok ? "g" : "r");
      notifyResult(ok ? "炼丹成功" : "炼丹失败 · 炸炉", ok ? "成丹已放入背包，丹道经验同步增加。" : "本炉没有成丹，残余药力已凝成低一阶灵草。", ok ? "good" : "bad", [NUM[t] + "阶" + ty + "丹 ×" + ok, "炸炉 ×" + fl].concat(byProd ? [HB[Math.max(0, t - 1)] + " ×" + byProd] : []));
    } else {
      notifyResult("炼丹未能开始", "请检查灵草数量与丹术等级；每炉需要三株同阶灵草。", "bad", ["本次未开炉"]);
    }
    ui();
  };

  /* 锻造：支持铸谱定向套装锻造 */
  W.forgeRun = function (t, s, n, setOpt) {
    let got = [];
    for (let i = 0; i < n; i++) {
      if (SL(G.fx) < t) { L("锻造术不足：需Lv" + t + "。", "r"); break; }
      let c = Math.floor(20 * 1.9 ** t);
      if (G.g < c || (G.inv["o:" + t] || 0) < 3 || (s === "b" && !G.inv["c:" + t])) break;
      G.g -= c;
      recordEcon("out", "锻造法器", c);
      dec("o:" + t, 3);
      if (s === "b") dec("c:" + t);
      let x = Math.random() + G.s.悟性 / 200 + (M().frg || 0) + TR("frg") + SL(G.fx) * 0.04 + (G.loc === "天工城" ? 0.15 : 0);
      let q = x > 1.25 ? 3 : x > 0.95 ? 2 : x > 0.55 ? 1 : 0;
      if (setOpt && q === 0) q = 1; /* 使用定向铸谱保底灵品以上 */
      let g = mk(s, t, q, setOpt || null);
      g.id = G.gid = (G.gid || 1) + 1;
      G.gear.push(g);
      G.fx += 3 + 2 * t;
      got.push(g.n);
      if (mon(0.1)) return 1;
    }
    capG();
    G.wlast = { k: "f", t, s, n, setOpt };
    L(got.length ? "【锻造】炉火" + got.length + "度，锻成：" + got.join("、") + "。" : "材料或灵石不足，无法开炉。", got.length ? "g" : "r");
    notifyResult(got.length ? "锻造成功" : "锻造未能开始", got.length ? "以下法器已放入法器囊，可前往背包装备。" : "请检查矿材、妖丹、灵石与锻造等级；每炉消耗三块同阶矿材。", got.length ? "good" : "bad", got.length ? got : ["本次未获得法器"]);
    ui();
  };

  W.wsUI = function () {
    let M_ = [["e", "淬炼·重铸·镶嵌"], ["a", "炼丹·丹方"], ["f", "锻造·图谱"]];
    let p = `<div class="seg">${M_.map(([k, n]) => `<span class="${wsM === k ? "on" : ""}" data-i="${act(() => { wsM = k; ui(); })}">${n}</span>`).join("")}</div>` +
      `<div class="cd"><small>炼丹Lv${SL(G.ax)}　锻造Lv${SL(G.fx)}（淬炼上限+${enhMx()}）　灵石${fm(G.g)}${G.loc === "天工城" ? "　天工城：淬炼+5%、锻造更佳" : ""}${G.loc === "药王谷" ? "　药王谷：成丹率+10%" : ""}</small></div>`;
    let a = [];
    if (wsM === "e") {
      let all = [...["w", "a", "b"].map((s) => G.eq[s]).filter(Boolean), ...G.gear.slice().sort((x, y) => (y.u != null) - (x.u != null) || y.v - x.v)];
      let g = gId(G.wsel) || all[0];
      if (g) G.wsel = g.id;
      p += `<div class="lst">${all.map((x) => `<div class="row${x === g ? " sel" : ""}" data-i="${act(() => { G.wsel = x.id; ui(); })}"><b class="q${x.q}">${isEq(x) ? "◆" : ""}${x.n}</b><small>+${x.e || 0}${x.u != null ? " 器灵Lv" + (x.l || 0) : ""}${x.gem && GEMS[x.gem] ? " · " + GEMS[x.gem].n : ""}</small><i>${fm(x.v)}</i></div>`).join("") || `<div class="cd"><small>暂无可淬炼的法器。<br>可前往上方 <b class="ac" style="cursor:pointer" data-i="${act(() => { wsM = "f"; ui(); })}">「锻造·图谱 ›」</b> 消耗灵矿亲手锻造，或在城镇坊市/历练中获取。</small></div>`}</div>`;
      if (g) {
        let t = Math.min(8, g.t);
        let afTxt = Array.isArray(g.af) && g.af.length ? g.af.map((x) => (TRN[x.k] || x.k) + "+" + Math.round(x.v * 100) + "%").join(" · ") : "无副词条";
        let gemTxt = g.gem && GEMS[g.gem] ? GEMS[g.gem].n + "（" + GEMS[g.gem].d + "）" : "未镶嵌";
        p += `<div class="cd"><b class="q${g.q}">${g.n}</b> +${g.e || 0}/${enhMx()}${g.set && GEAR_SETS[g.set] ? ` <span class="tg">${GEAR_SETS[g.set].n}</span>` : ""}` +
          `<br><small>词条：${afTxt} ｜ 灵珠：${gemTxt}</small>` +
          `<br><small>淬炼：${OR[t]}×2（有${G.inv["o:" + t] || 0}）＋灵石${fm(enhC(g))}（成功率${Math.round(enhP(g) * 100)}%）` +
          `${g.u != null ? "<br>祭炼：" + NUM[t] + "阶妖丹×1（有" + (G.inv["c:" + t] || 0) + "），器灵Lv" + (g.l || 0) + "（" + (g.x || 0) + "/" + (2 + (g.l || 0)) + "）" : ""}</small></div>`;
        let w = G.wlast;
        if (w && (w.k === "e" || w.k === "r")) a.push(["↻ 再来一次", () => (w.k === "e" ? enhRun(g, w.n, w.tgt) : riteRun(g, w.n))]);
        a.push(
          ["淬炼×1", () => enhRun(g, 1)],
          ["淬炼×5", () => enhRun(g, 5)],
          ["一键淬炼到上限", () => enhRun(g, 99, enhMx())],
          ["重铸词条(" + OR[t] + "×2)", () => reforgeRun(g)]
        );
        if (g.u != null) a.push(["祭炼×1", () => riteRun(g, 1)], ["祭炼×5", () => riteRun(g, 5)]);
        if (typeof GEMS !== "undefined") {
          Object.keys(GEMS).forEach((gk) => {
            a.push(["镶嵌·" + GEMS[gk].n.slice(0, 2) + "珠", () => inlayRun(g, gk), (G.inv["c:" + t] || 0) < 1]);
          });
        }
      }
    } else if (wsM === "a") {
      let ts = [...Array(9).keys()].filter((t) => (G.inv["h:" + t] || 0) > 0);
      let t = ts.includes(G.wa) ? G.wa : ts[0];
      if (t != null) G.wa = t;
      let alchRec = (G.recipes || []).filter((r) => RECIPES[r] && RECIPES[r].kind === "alch");
      const pillDesc = {
        培元: "增修为", 回春: "回气血50%", 聚灵: "回灵力50%", 清心: "稳道心",
        破境: "突破率+22%", 淬体: "增根骨", 凝神: "增悟性", 延寿: "增寿元", 悟道: "增功法熟练"
      };
      const estAlchPct = (tier, ty) => {
        let hasR = typeof RECIPES !== "undefined" && Array.isArray(G.recipes) && G.recipes.some((r) => RECIPES[r] && RECIPES[r].kind === "alch" && RECIPES[r].ty === ty);
        let sAlch = typeof sectAlchBon === "function" ? sectAlchBon() : 0;
        let cAlch = ((G.df && G.df.rooms && G.df.rooms.pill) || 0) * 0.03;
        let summerBon = typeof curSeason === "function" && curSeason() === "夏" ? 0.08 : 0;
        let p_ = 0.4 + G.s.悟性 / 80 + (G.r === "火灵根" ? 0.2 : 0) + (M().alc || 0) + TR("alc") + pathB("alc") + (hasR ? 0.15 : 0) + sAlch + cAlch + summerBon + SL(G.ax) * 0.03 + (G.loc === "药王谷" ? 0.1 : 0) - tier * 0.04;
        return Math.max(5, Math.min(98, Math.round(p_ * 100)));
      };
      let basePct = t != null ? estAlchPct(t, "培元") : estAlchPct(0, "培元");
      p += `<div class="lst">${ts.map((x) => `<div class="row${x === t ? " sel" : ""}" data-i="${act(() => { G.wa = x; ui(); })}"><b>${HB[x]}</b><small>${NUM[x]}阶灵药（3株一炉）</small><i>×${G.inv["h:" + x]}</i></div>`).join("") || `<div class="cd"><small>暂无灵药。可在主屏点击「采药」采集灵草，或在坊市材料行购得。</small></div>`}</div>` +
        `<div class="cd"><small>每炉消耗 <b>3 株</b>同阶灵药 · 当前基础成丹率约 <b class="g">${basePct}%</b>（炸炉可挽回低一阶灵草×1）。<br>已掌丹方：${alchRec.length ? alchRec.join("、") : "暂无（坊市可购，对应丹种成丹率+15%）"}</small></div>`;
      if (t != null) {
        let w = G.wlast;
        if (w && w.k === "a" && w.t === t) a.push(["↻ 再来一次", () => alchRun(t, w.ty, w.n), false, { sub: w.ty + "丹×" + w.n }]);
        let n = Math.floor((G.inv["h:" + t] || 0) / 3);
        Object.keys(PT).forEach((ty) => {
          let reqLv = Math.max(t, PT[ty]);
          let lk = reqLv > SL(G.ax);
          let pct = estAlchPct(t, ty);
          let subTxt = lk ? `需炼丹Lv${reqLv} · ${pillDesc[ty] || ""}` : `${pillDesc[ty] || ""} · 成丹${pct}%`;
          a.push([(lk ? "🔒" : "") + ty + "丹×1", () => alchRun(t, ty, 1), lk || n < 1, { sub: subTxt }]);
          if (n > 1) a.push([ty + "丹×" + n, () => alchRun(t, ty, n), lk, { sub: `全部开炉 · ${pct}%` }]);
        });
      }
    } else {
      let ts = [...Array(9).keys()].filter((t) => (G.inv["o:" + t] || 0) > 0);
      let t = ts.includes(G.wf) ? G.wf : ts[0];
      if (t != null) G.wf = t;
      let forgeRec = (G.recipes || []).filter((r) => RECIPES[r] && RECIPES[r].kind === "forge").map((r) => RECIPES[r].set);
      if (G.wfSet && !forgeRec.includes(G.wfSet)) G.wfSet = null;
      p += `<div class="lst">${ts.map((x) => `<div class="row${x === t ? " sel" : ""}" data-i="${act(() => { G.wf = x; ui(); })}"><b>${OR[x]}</b><small>${NUM[x]}阶矿材（3块一炉）</small><i>×${G.inv["o:" + x]}</i></div>`).join("") || `<div class="cd"><small>暂无矿材。可在主屏点击「采矿」获取灵矿，或在坊市材料行购得。</small></div>`}</div>` +
        `<div class="cd"><small>三块同阶矿材＋灵石${t != null ? fm(Math.floor(20 * 1.9 ** t)) : ""}；法宝另需同阶妖丹。需锻造Lv≥阶数。</small>` +
        (forgeRec.length ? `<div class="seg" style="margin-top:4px"><span class="${!G.wfSet ? "on" : ""}" data-i="${act(() => { G.wfSet = null; ui(); })}">随机铸造</span>${forgeRec.map((sn) => `<span class="${G.wfSet === sn ? "on" : ""}" data-i="${act(() => { G.wfSet = sn; ui(); })}">定向·${sn}套</span>`).join("")}</div>` : `<br><small class="mu">未掌握套装铸谱（可在坊市材料行购买）</small>`) +
        `</div>`;
      if (t != null) {
        let w = G.wlast;
        if (w && w.k === "f" && w.t === t) a.push(["↻ 再来一次（×" + w.n + "）", () => forgeRun(t, w.s, w.n, G.wfSet)]);
        [["w", "飞剑"], ["a", "宝甲"], ["b", "法宝"]].forEach(([s, n]) => a.push(["锻" + n + "×1", () => forgeRun(t, s, 1, G.wfSet), SL(G.fx) < t], ["锻" + n + "×3", () => forgeRun(t, s, 3, G.wfSet), SL(G.fx) < t]));
      }
    }
    a.push(["返回", () => goBack()]);
    return [p, a];
  };

  /* ---------- 坊市、动态库存、商会委托与拍卖行 ---------- */
  W.ensureShopStock = function () {
    let l = LC(), mx = l.shop, y = YR();
    if (G.shopStock && G.shopStock.y === y && G.shopStock.loc === G.loc) return;
    let hiT = Math.min(8, mx + 1);
    let list = [
      { k: "item", key: "h:" + hiT, q: 2, stock: 3, p: Math.floor(pr("h:" + hiT) * 2 * 2.1) },
      { k: "item", key: "o:" + hiT, q: 2, stock: 3, p: Math.floor(pr("o:" + hiT) * 2 * 2.1) },
      { k: "item", key: "c:" + hiT, q: 1, stock: 3, p: Math.floor(pr("c:" + hiT) * 2.1) }
    ];
    if (typeof RECIPES !== "undefined") {
      let availRec = Object.keys(RECIPES).filter((r) => !(G.recipes || []).includes(r) && RECIPES[r].t <= mx + 1);
      if (availRec.length) {
        let r = pick(availRec);
        list.push({ k: "recipe", rName: r, stock: 1, p: RECIPES[r].cost });
      }
    }
    G.shopStock = { y, loc: G.loc, list };
  };

  W.ensureOrders = function () {
    let l = LC(), mx = l.shop, y = YR();
    if (G.orders && G.orders.y === y && G.orders.loc === G.loc) return;
    let t = Math.min(8, Math.max(0, mx));
    let tLow = Math.max(0, t - 1);
    let pool = [
      { id: "o1", title: `${G.loc}丹铺急收购${HB[t]}×3`, needKey: "h:" + t, qty: 3, rwG: Math.floor(pr("h:" + t) * 3 * 1.9), rwRep: 3 },
      { id: "o2", title: `铸器坊收购${OR[t]}×3`, needKey: "o:" + t, qty: 3, rwG: Math.floor(pr("o:" + t) * 3 * 1.9), rwRep: 3 },
      { id: "o3", title: `商队急需${NUM[tLow]}阶培元丹×2`, needKey: "d:培元:" + tLow, qty: 2, rwG: Math.floor(PB["培元"] * 1.9 ** tLow * 2 * 1.4), rwRep: 4 }
    ];
    G.orders = { y, loc: G.loc, list: pool };
  };

  W.auGen = function () {
    let l = LC(), mx = l.shop, t1 = Math.min(8, mx + 1), t2 = Math.min(8, mx + 2), lots = [];
    let ar = ART.map((a, i) => i).filter((i) => !ART[i].x && !G.own.includes(i) && ART[i].t <= mx + 3);
    if (ar.length && ch(0.8)) {
      let i = pick(ar);
      lots.push({ k: "art", i, n: "名宝·" + ART[i].n, p: Math.floor((12 + 14 * ART[i].t) * 2.2 * 40) });
    }
    let g = mk(pick(["w", "a", "b"]), t1, rq(3) || 2);
    lots.push({ k: "gear", g, n: g.n, p: g.v * 45 });
    ["h", "o", "c"].sort(() => Math.random() - 0.5).slice(0, 2).forEach((x) => {
      let key = x + ":" + t2, q = 2 + rnd(2);
      lots.push({ k: "item", key, q, n: nm(key), p: Math.floor(pr(key) * q * 3.5) });
    });
    let ty = pick(["破境", "悟道", "淬体", "凝神"]), key = "d:" + ty + ":" + t1;
    lots.push({ k: "item", key, q: 1, n: nm(key), p: Math.floor(PB[ty] * 1.9 ** t1 * 2.2) });
    let ts = Object.keys(T).filter((x) => !T[x].x && !T[x].path && !G.tc.includes(x) && T[x].r <= mx + 2);
    if (ts.length) {
      let x = pick(ts);
      lots.push({ k: "tech", tech: x, n: "功法《" + x + "》", p: Math.floor(250 * 1.9 ** T[x].r * 2.5) });
    }
    G.au = { y: YR(), loc: G.loc, lots };
  };

  W.auBuy = function (i) {
    let o = G.au.lots[i];
    if (!o) return;
    if (G.g < o.p) { L("灵石不足。", "r"); return ui(); }
    G.g -= o.p;
    recordEcon("out", "拍卖行竞拍", o.p);
    if (o.k === "art") {
      let ag = mkA(o.i);
      ag.id = G.gid = (G.gid || 1) + 1;
      G.gear.push(ag);
      G.own.push(o.i);
    } else if (o.k === "gear") {
      o.g.id = G.gid = (G.gid || 1) + 1;
      G.gear.push(o.g);
    } else if (o.k === "item") add(o.key, o.q);
    else if (!G.tc.includes(o.tech)) G.tc.push(o.tech);
    capG();
    G.au.lots.splice(i, 1);
    L("拍得" + o.n + "！", "g");
    ui();
  };

  let shopQty = 1;
  W.shopUI = function () {
    let l = LC(), mx = l.shop, t = Math.min(stier, mx), a = [], extraHtml = "";
    let dscEff = dsc() * (typeof worldPriceMul === "function" ? worldPriceMul() : 1);
    const needConfirm = (cost, force) => force || cost >= 500 || (G.g > 0 && cost >= G.g * 0.5);
    const buy = (k, unitCost, q = 1) => {
      let total = unitCost * q;
      if (G.g < total) return L(`灵石不足（需${fm(total)}灵石）。`, "r"), ui();
      if (needConfirm(total, false) && !confirm(`确定花费 ${fm(total)} 灵石购入 ${nm(k)}${q > 1 ? "×" + q : ""}？`)) return;
      G.g -= total; recordEcon("out", "坊市采购", total); add(k, q);
      L("购得" + nm(k) + (q > 1 ? "×" + q : "") + `（-${fm(total)}灵石）。`, "g");
      ui();
    };
    /* 移动端重构：将 8 个坊市分类与品阶切换迁至顶部胶囊条，释放底部 ~180px 视口且防滑动误购 */
    let secSeg = `<div class="seg wrap">` + [1, 2, 3, 4, 5, 6, 7, 8].filter((i) => i !== 5 || l.au).map((i) =>
      `<span class="${i === sec ? "on" : ""}" data-i="${act(() => { sec = i; ui(); })}">${SEC[i - 1]}</span>`
    ).join("") + `</div>`;
    let tierSeg = sec < 4
      ? `<div class="seg" style="margin-top:-2px">` + Array.from({ length: mx + 1 }, (_, ti) =>
          `<span class="${ti === t ? "on" : ""}" data-i="${act(() => { stier = ti; ui(); })}">${NUM[ti]}阶${ti === RT() ? "·当前" : ""}</span>`
        ).join("") + `</div>`
      : "";
    if (sec === 1) {
      extraHtml += `<div class="sub">${NUM[t]}阶丹药（点右侧按钮购买 · 滑动不误触）</div>` + Object.keys(PB).map((ty) => {
        let unitC = Math.floor(PB[ty] * 1.9 ** t * dscEff), totalC = unitC * shopQty, k = "d:" + ty + ":" + t;
        let canBuy = G.g >= totalC;
        let eff = (typeof PILL !== "undefined" && PILL[ty]) ? PILL[ty] : "实用丹药";
        return `<div class="row${canBuy ? "" : " dis"}" style="cursor:default"><b>${NUM[t]}阶${ty}丹 <small class="mu">持有${G.inv[k] || 0}</small></b><small>${eff}</small>` +
          `<span class="tg" style="${canBuy ? "cursor:pointer" : "opacity:.5"}" ${canBuy ? `data-i="${act(() => buy(k, unitC, shopQty))}"` : ""}>购×${shopQty}·${fm(totalC)}</span></div>`;
      }).join("");
      a.push([`批量数量：×${shopQty}（点此切换）`, () => { shopQty = shopQty === 1 ? 5 : 1; ui(); }]);
    }
    if (sec === 2) {
      extraHtml += `<div class="sub">${NUM[t]}阶法器（点右侧按钮购买）</div>` + ["w", "a", "b"].flatMap((s) => [1, 2].map((q) => {
        let g = mk(s, t, q), c = Math.floor(g.v * (q === 1 ? 12 : 30) * dscEff), canBuy = G.g >= c;
        return `<div class="row${canBuy ? "" : " dis"}" style="cursor:default"><b class="q${q}">${g.n}</b><small>${gDesc(g)}</small>` +
          `<span class="tg" style="${canBuy ? "cursor:pointer" : "opacity:.5"}" ${canBuy ? `data-i="${act(() => {
            if (G.g < c) return L("灵石不足。", "r"), ui();
            if (needConfirm(c, false) && !confirm(`确定花费 ${fm(c)} 灵石购买【${g.n}】？`)) return;
            G.g -= c; recordEcon("out", "兵器铺购器", c); g.id = G.gid = (G.gid || 1) + 1; G.gear.push(g); capG(); L("购得" + g.n + "。", "g"); ui();
          })}"` : ""}>买·${fm(c)}</span></div>`;
      })).join("");
    }
    if (sec === 3) {
      ensureShopStock();
      let matHint = { h: "炼丹灵草", o: "炼器矿材", c: "祭炼妖丹" };
      extraHtml += `<div class="sub">${NUM[t]}阶基础材料（点右侧按钮购买）</div>` + ["h", "o", "c"].map((x) => {
        let k = x + ":" + t, unitC = Math.floor(pr(k) * 2.4 * dscEff), totalC = unitC * shopQty, canBuy = G.g >= totalC;
        return `<div class="row${canBuy ? "" : " dis"}" style="cursor:default"><b>${nm(k)} <small class="mu">持有${G.inv[k] || 0}</small></b><small>${matHint[x]}</small>` +
          `<span class="tg" style="${canBuy ? "cursor:pointer" : "opacity:.5"}" ${canBuy ? `data-i="${act(() => buy(k, unitC, shopQty))}"` : ""}>购×${shopQty}·${fm(totalC)}</span></div>`;
      }).join("");
      a.push([`批量数量：×${shopQty}（点此切换）`, () => { shopQty = shopQty === 1 ? 5 : 1; ui(); }]);
      let stk = (G.shopStock && G.shopStock.list) || [];
      if (stk.length) {
        extraHtml += `<div class="sub">本年限量高阶稀材与图谱</div>` + stk.map((it) => {
          let label = it.k === "recipe" ? `图谱【${it.rName}】` : `${nm(it.key)}×${it.q}`;
          let desc = it.k === "recipe" ? RECIPES[it.rName].d : "比高阶市价更为稳妥的限量稀材";
          let soldOut = it.stock <= 0 || (it.k === "recipe" && (G.recipes || []).includes(it.rName));
          let canBuy = !soldOut && G.g >= it.p;
          return `<div class="row${soldOut || !canBuy ? " dis" : ""}" style="cursor:default"><b>${label}</b><small>${desc} · 余${it.stock}</small>` +
            `<span class="tg" style="${canBuy ? "cursor:pointer" : "opacity:.5"}" ${canBuy ? `data-i="${act(() => {
              if (G.g < it.p) return L("灵石不足。", "r"), ui();
              if (needConfirm(it.p, false) && !confirm(`确定花费 ${fm(it.p)} 灵石购买 ${label}？`)) return;
              G.g -= it.p;
              recordEcon("out", "稀有材料与图谱", it.p);
              it.stock--;
              if (it.k === "recipe") {
                if (!G.recipes.includes(it.rName)) G.recipes.push(it.rName);
                L("购得并研习【" + it.rName + "】！", "g");
              } else {
                add(it.key, it.q);
                L("购得特供稀材：" + label + "。", "g");
              }
              ui();
            })}"` : ""}>${soldOut ? "已售/已学" : "买·" + fm(it.p)}</span></div>`;
        }).join("");
      }
    }
    if (sec === 4) {
      let techList = Object.keys(T).filter((x) => !T[x].x && !T[x].path && !G.tc.includes(x) && T[x].r <= Math.min(mx, RT() + 1));
      extraHtml += `<div class="sub">可习得功法（点右侧按钮购买）</div>` + (techList.map((x) => {
        let c = Math.floor(250 * 1.9 ** T[x].r * dsc()), canBuy = G.g >= c;
        return `<div class="row${canBuy ? "" : " dis"}" style="cursor:default"><b>《${x}》</b><small>${T[x].cat || "术"} · ${T[x].d || ""}</small>` +
          `<span class="tg" style="${canBuy ? "cursor:pointer" : "opacity:.5"}" ${canBuy ? `data-i="${act(() => {
            if (G.g < c) return L("灵石不足。", "r"), ui();
            if (!confirm(`确定花费 ${fm(c)} 灵石购习功法《${x}》？`)) return;
            G.g -= c; recordEcon("out", "购买功法", c); G.tc.push(x); L("习得《" + x + "》！", "g"); ui();
          })}"` : ""}>习得·${fm(c)}</span></div>`;
      }).join("") || `<div class="row"><small>当前阶数暂无未学功法</small></div>`);
    }
    if (sec === 5) {
      if (!G.au || G.au.loc !== G.loc || G.au.y !== YR()) auGen();
      extraHtml += `<div class="sub">本年拍卖会珍品</div>` + G.au.lots.map((o, i) => {
        let canBuy = G.g >= o.p;
        return `<div class="row${canBuy ? "" : " dis"}" style="cursor:default"><b>${o.n}${o.q > 1 ? "×" + o.q : ""}</b><small>竞拍珍宝</small>` +
          `<span class="tg" style="${canBuy ? "cursor:pointer" : "opacity:.5"}" ${canBuy ? `data-i="${act(() => {
            if (confirm(`确定出价 ${fm(o.p)} 灵石拍下【${o.n}】？`)) auBuy(i);
          })}"` : ""}>竞拍·${fm(o.p)}</span></div>`;
      }).join("");
    }
    if (sec === 6) {
      ensureOrders();
      let list = (G.orders && G.orders.list) || [];
      extraHtml += `<div class="sub">本年商会委托（每年刷新）</div>` + list.map((ord) => {
        let have = G.inv[ord.needKey] || 0;
        let ok = !ord.done && have >= ord.qty;
        return `<div class="row${ord.done ? " sel" : !ok ? " dis" : ""}" style="cursor:default"><b>${ord.title}</b><small>持有 ${have}/${ord.qty} · 报酬 ${fm(ord.rwG)}灵石</small>` +
          `<span class="tg" style="${ok ? "cursor:pointer" : "opacity:.6"}" ${ok ? `data-i="${act(() => {
            dec(ord.needKey, ord.qty);
            G.g += ord.rwG;
            G.rp.正道 += ord.rwRep;
            recordEcon("in", "商会委托报酬", ord.rwG);
            ord.done = true;
            if (G.f.sect) { G.sc += 15; G.st += 15; }
            L(`【商会委托】交付${nm(ord.needKey)}×${ord.qty}，获酬金${fm(ord.rwG)}灵石、正道声望+${ord.rwRep}！`, "g");
            ui();
          })}"` : ""}>${ord.done ? "✓已交" : ok ? "交付 ›" : "不足"}</span></div>`;
      }).join("");
    }
    if (sec === 7) {
      let matVal = 0, gearVal = 0;
      Object.keys(G.inv).forEach((k) => { if (/^[hoc]:/.test(k) && !G.lk[k]) matVal += sellP(k) * G.inv[k]; });
      G.gear.forEach((g) => { if (g.u == null && !g.lk) gearVal += Math.floor(g.v * 6); });
      extraHtml += `<div class="cd"><b>一键清仓估价</b><br><small>未锁定材料可售：<b class="g">${fm(matVal)}灵石</b><br>未装备未锁法器可售：<b class="g">${fm(gearVal)}灵石</b><br>（已锁定物品与名宝会自动保留）</small></div>`;
      a.push(
        [`卖未锁材料(+${fm(matVal)})`, () => {
          let v = 0;
          Object.keys(G.inv).forEach((k) => { if (/^[hoc]:/.test(k) && !G.lk[k]) { v += sellP(k) * G.inv[k]; delete G.inv[k]; } });
          G.g += v; recordEcon("in", "出售材料", v); L("卖出材料，得" + fm(v) + "灵石。", "g"); ui();
        }, matVal <= 0],
        [`卖闲置法器(+${fm(gearVal)})`, () => {
          let v = 0;
          G.gear = G.gear.filter((g) => { if (g.u != null || g.lk) return true; v += Math.floor(g.v * 6); return false; });
          G.g += v; recordEcon("in", "出售法器", v); L("卖出法器，得" + fm(v) + "灵石。", "g"); ui();
        }, gearVal <= 0]
      );
    }
    if (sec === 8) {
      let ph = typeof curPhase === "function" ? curPhase() : "白昼";
      let bmOpen = ph === "深夜" || ph === "月圆之夜" || (G.rp && G.rp.魔道 >= 20);
      let snLv = SL(G.sn), luckB = (G.s.机缘 || 5) * 0.01 + snLv * 0.02 + (conB("luck") ? 0.08 : 0);
      let stones = [
        { k: "low", n: "下品混沌石", tier: Math.min(8, mx), cost: Math.floor(80 * 1.8 ** Math.min(8, mx) * dscEff) },
        { k: "mid", n: "中品太古源石", tier: Math.min(8, mx + 1), cost: Math.floor(220 * 1.85 ** Math.min(8, mx) * dscEff) },
        { k: "hi", n: "上品仙源奇石", tier: Math.min(8, mx + 2), cost: Math.floor(600 * 1.9 ** Math.min(8, mx) * dscEff) }
      ];
      let openStone = (st) => {
        if (G.g < st.cost) return L("灵石不足以购石鉴宝。", "r"), ui();
        if (!confirm(`确定花费 ${fm(st.cost)} 灵石切开【${st.n}】？`)) return;
        G.g -= st.cost;
        recordEcon("out", "赌石鉴宝", st.cost);
        let rollV = Math.random() + luckB * 0.45 + (st.k === "hi" ? 0.18 : st.k === "mid" ? 0.08 : 0);
        if (rollV >= 1.15) {
          let artN = ga(st.tier);
          if (artN) { L(`【惊天出绿·名宝】切开「${st.n}」，紫气冲霄！竟藏着上古名宝【${artN}】！`, "g"); return ui(); }
        }
        if (rollV >= 0.88) {
          let gObj = gg(st.tier, st.k === "hi" ? 3 : 2);
          L(`【赌石大涨】一刀破石，宝光绽放！切出【${gObj}】！`, "g");
        } else if (rollV >= 0.55) {
          let rwG = Math.floor(st.cost * (1.4 + Math.random() * 0.8));
          G.g += rwG; recordEcon("in", "赌石回本", rwG);
          add("o:" + st.tier, 2); add("c:" + st.tier, 1);
          L(`【赌石小赚】切出纯净灵髓与矿妖珍宝，变现灵石 ${fm(rwG)} 及 ${OR[st.tier]}×2！`, "g");
        } else {
          add("o:" + Math.max(0, st.tier - 1), 1);
          L(`【切石石垮】切开「${st.n}」，只余一缕普通石皮（得${OR[Math.max(0, st.tier - 1)]}×1）。`, "mu");
        }
        ui();
      };
      let senseHint = snLv >= 3 ? "（神识通灵，隐见紫意盈石，吉兆颇浓！）" : "（提升神识与机缘可看破更多石内宝气）";
      extraHtml += `<div class="sub">源石鉴宝坊 · ${senseHint}</div>` +
        stones.map((st) => {
          let canBuy = G.g >= st.cost;
          return `<div class="row${canBuy ? "" : " dis"}" style="cursor:default"><b>🎲 切「${st.n}」</b><small>含${NUM[st.tier]}阶神材/高品法器/名宝几率</small>` +
            `<span class="tg" style="${canBuy ? "cursor:pointer" : "opacity:.5"}" ${canBuy ? `data-i="${act(() => openStone(st))}"` : ""}>切石·${fm(st.cost)}</span></div>`;
        }).join("");

      let bmTier = Math.min(8, mx + 1);
      let bmPillC = Math.floor(PB["破境"] * 1.9 ** bmTier * 0.8);
      let bmCoreC = Math.floor(pr("c:" + bmTier) * 3 * 0.78);
      extraHtml += `<div class="sub">子夜黑市（${bmOpen ? `<span class="g">交易中 · ${ph}</span>` : `<span class="r">未开放 · 需深夜/月圆之夜或魔道声望≥20</span>`}）</div>`;
      if (bmOpen) {
        let bmGear = mk(pick(["w", "a", "b"]), bmTier, 2);
        let bmGearC = Math.floor(bmGear.v * 20);
        extraHtml += `<div class="row${G.g < bmPillC ? " dis" : ""}" style="cursor:default"><b>🕶 黑市暗渡·${NUM[bmTier]}阶破境丹</b><small>八折秘渠急售</small>` +
          `<span class="tg" style="${G.g >= bmPillC ? "cursor:pointer" : "opacity:.5"}" ${G.g >= bmPillC ? `data-i="${act(() => {
            if (G.g < bmPillC) return L("灵石不足。", "r"), ui();
            if (needConfirm(bmPillC, false) && !confirm(`确定花费 ${fm(bmPillC)} 灵石在黑市购入【${NUM[bmTier]}阶破境丹】？`)) return;
            G.g -= bmPillC; recordEcon("out", "黑市交易", bmPillC); add("d:破境:" + bmTier, 1);
            L(`【黑市】匿名购得紧俏货【${NUM[bmTier]}阶破境丹】×1！`, "g"); ui();
          })}"` : ""}>买·${fm(bmPillC)}</span></div>` +
          `<div class="row${G.g < bmCoreC ? " dis" : ""}" style="cursor:default"><b>🕶 走私妖丹批货（${NUM[bmTier]}阶×3）</b><small>低于市价，炼器祭魂必备</small>` +
          `<span class="tg" style="${G.g >= bmCoreC ? "cursor:pointer" : "opacity:.5"}" ${G.g >= bmCoreC ? `data-i="${act(() => {
            if (G.g < bmCoreC) return L("灵石不足。", "r"), ui();
            if (needConfirm(bmCoreC, false) && !confirm(`确定花费 ${fm(bmCoreC)} 灵石购入走私妖丹×3？`)) return;
            G.g -= bmCoreC; recordEcon("out", "黑市交易", bmCoreC); add("c:" + bmTier, 3);
            L(`【黑市】低价吃进【${NUM[bmTier]}阶妖丹】×3！`, "g"); ui();
          })}"` : ""}>买·${fm(bmCoreC)}</span></div>` +
          `<div class="row${G.g < bmGearC ? " dis" : ""}" style="cursor:default"><b>🕶 神秘来历宝品法器</b><small>含套装/词条的高阶法器（${NUM[bmTier]}阶）</small>` +
          `<span class="tg" style="${G.g >= bmGearC ? "cursor:pointer" : "opacity:.5"}" ${G.g >= bmGearC ? `data-i="${act(() => {
            if (G.g < bmGearC) return L("灵石不足。", "r"), ui();
            if (needConfirm(bmGearC, true) && !confirm(`确定花费 ${fm(bmGearC)} 灵石拍下神秘【${bmGear.n}】？`)) return;
            G.g -= bmGearC; recordEcon("out", "黑市交易", bmGearC); bmGear.id = G.gid = (G.gid || 1) + 1; G.gear.push(bmGear); capG();
            L(`【黑市】拍下来源不明的【${bmGear.n}】！`, "g"); ui();
          })}"` : ""}>买·${fm(bmGearC)}</span></div>`;
      } else {
        a.push(["🌙 静候至深夜进黑市", () => { if (typeof toggleDayNight === "function") toggleDayNight("深夜"); else ui(); }]);
      }
    }
    a.push(["离开坊市", () => { shop = 0; ui(); }]);
    let ds = [
      "丹药铺：各类丹药，阶数越高药效越强。",
      "兵器铺：法器分常品与珍品。",
      "材料行：常售与年度限量稀材、丹方铸谱。",
      "功法阁：出售术法与高深心法，需境界匹配。",
      "拍卖行：每年更新，专售高阶与稀有之物，名宝亦偶现。",
      "商会委托：高价收购指定物资，赚取灵石与声望。",
      "出售：按市价折算收购未锁材料与闲置法器，名宝不收。",
      "赌石·黑市：以神识鉴宝切石赌奇珍；深夜或月圆之时更开启子夜黑市。"
    ][sec - 1];
    return [secSeg + tierSeg + `<div class="cd" style="padding:7px 10px"><b>${G.loc} · ${SEC[sec - 1]}</b>　<small>灵石 <b>${fm(G.g)}</b> · 货源至${NUM[mx]}阶${dsc() < 1 ? " · 宗门" + Math.round(dsc() * 100) / 10 + "折" : ""}</small><br><small class="mu">${ds}</small></div>` + extraHtml, a];
  };

  /* ---------- 阵法系统 ---------- */
  W.zx = (id, n) => { if (G.zf && G.zf[id] != null) G.zf[id] += n; G.zd = (G.zd || 0) + n; };
  W.zLearn = function (id) {
    if (G.zf[id] != null) return;
    G.zf[id] = 0;
    L("习得阵法《" + FM[id].n + "》！可在“阵法”页布置。", "g");
  };
  W.zNeed = (id) => Math.min(8, Math.max(FM[id].t, RT() - 1));
  W.zFlag = (id) => {
    let n = zNeed(id);
    for (let t = n; t < 9; t++) if ((G.inv["q:" + t] || 0) >= FM[id].q) return t;
    return -1;
  };
  W.zSet = function (id) {
    let f = FM[id], t = zFlag(id);
    if (t < 0) return L("布置" + f.n + "需" + NUM[zNeed(id)] + "阶或更高阵旗×" + f.q + "。", "r"), ui();
    dec("q:" + t, f.q);
    let l = ZL(id);
    zx(id, 4);
    if (f.k === "s") {
      G.zs = { id, loc: G.loc, mo: f.mo + 3 * l };
      L("你于" + G.loc + "插下" + f.q + "面阵旗，" + f.n + "成，四方灵气缓缓汇聚（持续" + G.zs.mo + "月）。", "g");
    } else {
      G.zc = { id, n: f.ch + (l >= 5 ? 1 : 0) };
      L(f.n + "已炼入阵盘，随身携带（可用" + G.zc.n + "次）。", "g");
    }
    if (mon(0.1)) return;
    ui();
  };
  W.zCult = () => {
    let arrBon = G.zs && G.zs.mo > 0 && G.zs.loc === G.loc ? 1 + FM[G.zs.id].ef(ZL(G.zs.id)) : 1;
    let sHome = typeof sectHome === "function" ? sectHome(curSectObj()) : "青云宗";
    let sectRankBon = G.f.sect && G.loc === sHome ? 1 + 0.06 * (G.sr || 0) : 1;
    let veinBon = typeof sectVeinBon === "function" ? sectVeinBon() : 1;
    let caveBon = G.df && G.df.loc === G.loc ? 1 + (((G.df.rooms && G.df.rooms.spirit) || 0) * 0.06) : 1;
    return arrBon * sectRankBon * veinBon * caveBon;
  };
  W.zTick = function () {
    let s = G.zs;
    if (s && s.mo > 0) {
      if (s.loc === G.loc) zx(s.id, 0.5);
      if (--s.mo <= 0) {
        L(G.zs.loc + "的" + FM[s.id].n + "阵旗灵力耗尽，阵法消散。", "mu");
        G.zs = null;
      }
    }
  };
  W.zFight = function () {
    let c = G.zc, e = G.e;
    if (!c || c.n <= 0 || !e) return;
    let f = FM[c.id];
    if (f.act || (f.tr && e.k === "n")) return;
    e.z = c.id;
    e.zl = ZL(c.id);
    c.n--;
    zx(c.id, 1);
    L("阵旗飞旋，" + f.n + "展开！（余" + c.n + "次）", "g");
    if (c.n <= 0) G.zc = null;
  };
  W.zDef = () => {
    let e = G.e;
    return !e || !e.z ? 0 : e.z === "sx" ? FM.sx.ef(e.zl) : e.z === "jg" && e.k !== "n" ? FM.jg.ef(e.zl) : 0;
  };
  W.zHit = function () {
    let e = G.e;
    if (e && e.z === "gj" && e.hp > 0) {
      let d = Math.max(1, Math.floor(AT() * FM.gj.ef(e.zl)));
      e.hp -= d;
      L("庚金剑气追斩，再造成" + fm(d) + "点伤害。", "g");
    }
  };
  W.zBtn = function (a, e) {
    let c = G.zc;
    if (c && c.n > 0 && FM[c.id].act) a.push(["催动" + FM[c.id].n + "(" + c.n + ")", () => ac("z"), c.id === "mz" && e.k !== "n"]);
  };
  W.zUse = function () {
    let c = G.zc, e = G.e, f = FM[c.id], l = ZL(c.id);
    c.n--;
    zx(c.id, 1);
    if (c.n <= 0) G.zc = null;
    if (c.id === "mz") {
      G.e = null;
      L("你掐诀催动迷踪阵，白雾四起，身形没入阵中，脱离了战斗。", "g");
      ui();
      return 1;
    }
    let n = f.ef(l);
    if (e.b || e.k !== "n") n = Math.max(1, Math.floor(n / 2));
    e.tr = n;
    L("困龙阵锁链交缠，" + e.n + "被困" + n + "回合！", "g");
    return 0;
  };
  W.zBt = function (r) {
    let c = G.zc;
    if (r >= 6 || !c || c.id !== "jg" || c.n <= 0) return 0;
    c.n--;
    zx("jg", 1);
    if (c.n <= 0) G.zc = null;
    L("九宫渡劫阵运转，护住你周身经脉。", "g");
    return FM.jg.ef(ZL("jg")) * 0.4;
  };
  W.zCraft = function (t) {
    if (ZD() < t) return L("阵道不足：炼制" + NUM[t] + "阶阵旗需阵道Lv" + t + "。", "r"), ui();
    let c = Math.floor(15 * 1.9 ** t * dsc());
    if (G.g < c) return L("灵石不足（需" + fm(c) + "）。", "r"), ui();
    if ((G.inv["o:" + t] || 0) < 2) return L("需" + OR[t] + "×2。", "r"), ui();
    G.g -= c;
    recordEcon("out", "炼制阵旗", c);
    dec("o:" + t, 2);
    let n = 3 + (G.loc === "天工城" ? 1 : 0) + (ZD() >= t + 4 ? 1 : 0);
    add("q:" + t, n);
    G.zd += 3 + 2 * t;
    L("你以" + OR[t] + "为骨、灵石为引，炼成" + NUM[t] + "阶阵旗×" + n + "。", "g");
    if (mon(0.1)) return;
    ui();
  };
  W.zStudy = function () {
    if (mon(0.15)) return;
    Object.keys(G.zf).forEach((k) => zx(k, 2));
    G.zd += 1;
    L("你闭门推演阵图一月，诸阵熟练度提升。", "g");
    ui();
  };
  W.zUI = function () {
    let ks = Object.keys(FM), kn = ks.filter((k) => G.zf[k] != null);
    let fl = Object.keys(G.inv).filter((k) => k[0] === "q").sort().map((k) => nm(k) + "×" + G.inv[k]).join("　") || "无";
    let a = [], s = G.zs, c = G.zc;
    let p = `<div class="cd"><b>阵道 Lv${ZD()}</b>（经验${Math.floor(G.zd)}）<br>阵旗：${fl}<br><small>阵旗可用两块同阶矿材加灵石炼制（需阵道Lv≥阶数，天工城地火旺可多出一面），或在宗门宝库、部分城中人物处购得。布阵需不低于“当前大境界减一”阶的阵旗。阵法每次布置、触发都会增长熟练度，等级越高效果越强。</small></div>` +
      `<div class="cd"><b>已布阵法</b><br>${s ? FM[s.id].n + "@" + s.loc + "（余" + s.mo + "月" + (s.loc === G.loc ? "，生效中" : "，不在此地") + "）" : "地阵：无"}<br>${c ? "阵盘：" + FM[c.id].n + "（余" + c.n + "次）" : "阵盘：无"}</div>` +
      `<div class="cd"><b>已习阵法</b><br>${kn.map((k) => { let f = FM[k], l = ZL(k); return `<b>${f.n}</b> Lv${l}（${f.fx(f.ef(l))}）<br><small>${f.d}；需${NUM[zNeed(k)]}阶阵旗×${f.q}</small>`; }).join("<br>") || "<small>尚未习得任何阵法。</small>"}</div>` +
      (kn.length < ks.length ? `<div class="cd"><b>未习阵法</b><br><small>${ks.filter((k) => G.zf[k] == null).map((k) => FM[k].n + "：" + FM[k].d + "（得自：" + FM[k].src + "）").join("<br>")}</small></div>` : "");
    kn.forEach((k) => a.push([(FM[k].k === "s" ? "布置" : "炼入阵盘：") + FM[k].n, () => zSet(k), zFlag(k) < 0]));
    for (let t = 0; t < 9; t++) if ((G.inv["o:" + t] || 0) >= 2) a.push(["炼制" + NUM[t] + "阶阵旗（" + OR[t] + "×2）", () => zCraft(t), ZD() < t]);
    a.push(["推演阵图（一月）", zStudy, !kn.length], ["返回", () => goBack()]);
    return [p, a];
  };

  /* ---------- 洞府功能房、灵田药圃、迁址与灵兽苑 ---------- */
  W.CAVE_ROOMS = {
    spirit: { n: "聚灵室", max: 5, d: "洞府内闭关修炼额外+6%/级" },
    forge: { n: "炼器室", max: 5, d: "全九州工坊淬炼成功率+2%/级" },
    pill: { n: "炼丹房", max: 5, d: "全九州工坊成丹率+3%/级" },
    guard: { n: "护洞禁制", max: 5, d: "防御宵小，每月偶迎道友拜访赠礼" }
  };

  W.PET_SPECIES = {
    "赤焰幼狐": { stages: ["赤焰幼狐", "九尾炎狐", "太古天狐"], sk: "burn", skN: "狐火焚天", trait: "灵动", d: "攻击灼烧敌人，三阶化作九尾天狐。" },
    "青鸾雏鸟": { stages: ["青鸾雏鸟", "碧霄青鸾", "九天圣鸾"], sk: "heal", skN: "圣鸾甘霖", trait: "温顺", d: "战中替主疗伤回血，庇护生机。" },
    "玄龟": { stages: ["玄龟", "镇岳灵龟", "太古玄武"], sk: "shield", skN: "玄甲护主", trait: "沉稳", d: "为你生成护体灵盾并撞击敌人。" },
    "白虎幼崽": { stages: ["白虎幼崽", "庚金白虎", "戮神圣虎"], sk: "break", skN: "庚金撕甲", trait: "好战", d: "凶猛扑击，大幅削弱敌方防御。" },
    "雷豹": { stages: ["雷豹", "紫电风雷豹", "九霄雷麒"], sk: "stun", skN: "奔雷震慑", trait: "迅捷", d: "驾驭雷霆有几率麻痹震晕对手。" },
    "噬金虫": { stages: ["噬金虫", "太乙噬金螟", "混沌灵虫"], sk: "pierce", skN: "噬灵吸元", trait: "贪婪", d: "无视护甲啃噬敌元，吸取反哺气血。" }
  };

  let dfTab = 0;

  W.dfCost = () => Math.floor(400 * 1.9 ** Math.min(8, tr0()));
  W.dfUp = () => Math.floor(600 * 1.9 ** Math.min(8, RT()) * G.df.lv);
  W.jlHere = () => (G.zs && G.zs.mo > 0 && G.zs.loc === G.loc) || (G.df && G.df.loc === G.loc && G.df.jl);

  W.ensureCave = function () {
    if (!G || !G.df) return null;
    let d = G.df;
    d.rooms = d.rooms || { spirit: 1, forge: 0, pill: 0, guard: 0 };
    if (!Array.isArray(d.plots) || !d.plots.length) {
      let t = Math.min(8, RT());
      d.plots = [{ t, grow: 0 }, { t, grow: 0 }, { t, grow: 0 }];
    }
    if (d.autoHarvest == null) d.autoHarvest = 1;
    return d;
  };

  W.ensurePets = function () {
    if (!G) return [];
    G.pets = Array.isArray(G.pets) ? G.pets : [];
    if (G.f && G.f.pet && !G.pets.length) {
      let sp = PET_SPECIES[G.f.pet] ? G.f.pet : "赤焰幼狐";
      let petObj = { id: "pet_init", sp, n: G.f.pet, stage: 1, lv: 1, exp: 0, intimacy: 65, trait: PET_SPECIES[sp].trait, life: 150, maxLife: 150 };
      G.pets.push(petObj);
      G.activePet = petObj.id;
    }
    if (G.activePet && !G.pets.some((p) => p.id === G.activePet)) {
      G.activePet = G.pets.length ? G.pets[0].id : null;
    }
    if (G.pets.length && !G.activePet) G.activePet = G.pets[0].id;
    let curP = G.pets.find((p) => p.id === G.activePet);
    if (G.f) G.f.pet = curP ? curP.n : null;
    return G.pets;
  };

  W.activePetObj = function () {
    ensurePets();
    return (G && Array.isArray(G.pets) && G.pets.find((p) => p.id === G.activePet)) || null;
  };

  W.upgradeCaveRoom = function (k) {
    let d = ensureCave(), info = CAVE_ROOMS[k];
    if (!d || !info) return;
    let curLv = d.rooms[k] || 0;
    if (curLv >= info.max) return L(info.n + "已达满级！", "mu"), ui();
    let c = Math.floor(160 * 1.85 ** curLv);
    if (G.g < c) return L(`扩建${info.n}需灵石${fm(c)}。`, "r"), ui();
    G.g -= c;
    recordEcon("out", "洞府房间扩建", c);
    d.rooms[k] = curLv + 1;
    L(`【洞府建设】你将「${info.n}」修缮至 Lv${curLv + 1}！`, "g");
    ui();
  };

  W.plantPlot = function (idx) {
    let d = ensureCave();
    if (!d || !d.plots[idx]) return;
    d.plots[idx].t = Math.min(8, RT());
    d.plots[idx].grow = 0;
    L(`灵田#${idx + 1} 播下【${HB[d.plots[idx].t]}】灵种（约6月成熟）。`, "g");
    ui();
  };

  W.harvestPlot = function (idx) {
    let d = ensureCave();
    if (!d || !d.plots[idx] || d.plots[idx].grow < 6) return;
    let qty = 1 + Math.floor(d.lv / 2);
    let t = d.plots[idx].t;
    add("h:" + t, qty);
    d.plots[idx].grow = 0;
    d.plots[idx].t = Math.min(8, RT());
    L(`灵田#${idx + 1} 收获【${HB[t]}】×${qty}，并已补种新苗。`, "g");
    ui();
  };

  W.relocateCave = function () {
    let d = ensureCave();
    if (!d || LC().sect || d.loc === G.loc) return;
    let c = Math.floor(200 * 1.6 ** Math.min(6, RT()));
    if (G.g < c) return L(`洞府迁址需搬阵费灵石${fm(c)}。`, "r"), ui();
    G.g -= c;
    recordEcon("out", "洞府迁址", c);
    let oldLoc = d.loc;
    d.loc = G.loc;
    L(`【洞府迁址】你启出地脉阵基，花费${fm(c)}灵石将洞府（含全部房间与灵田）自${oldLoc}迁至【${G.loc}】！`, "g");
    addBio("洞府迁址", `将洞府从${oldLoc}迁至${G.loc}。`);
    ui();
  };

  W.capturePet = function () {
    let pets = ensurePets();
    if (pets.length >= 5) return L("灵兽苑栏位已满（最多收养5只灵兽）。", "mu"), ui();
    let cost = 150 + pets.length * 100;
    if (G.g < cost) return L(`布设诱兽灵饵需灵石${fm(cost)}。`, "r"), ui();
    G.g -= cost;
    recordEcon("out", "寻觅收服灵兽", cost);
    let sp = pick(Object.keys(PET_SPECIES)), info = PET_SPECIES[sp];
    let pObj = { id: "pet_" + Date.now() + "_" + rnd(999), sp, n: info.stages[0], stage: 1, lv: 1, exp: 0, intimacy: 60, trait: info.trait, life: 150, maxLife: 150 };
    pets.push(pObj);
    if (!G.activePet) G.activePet = pObj.id;
    ensurePets();
    L(`【收服灵兽】山林间灵光一闪，你成功降伏灵兽【${pObj.n}】（绝技：${info.skN}）！`, "g");
    addBio("收服灵兽", `在游历中收服灵兽【${pObj.n}】。`);
    ui();
  };

  W.feedPet = function (pid) {
    let pets = ensurePets(), p = pets.find((x) => x.id === pid);
    if (!p) return;
    let foodKey = Object.keys(G.inv).filter((k) => k[0] === "c" || k[0] === "h").sort((a, b) => tk(a) - tk(b))[0];
    if (!foodKey) return L("储物袋中没有灵草或妖丹可供喂养灵兽。", "r"), ui();
    dec(foodKey, 1);
    let t = tk(foodKey);
    p.exp += 40 + t * 15;
    p.intimacy = Math.min(100, (p.intimacy || 50) + 8);
    p.life = Math.min(p.maxLife || 150, (p.life || 100) + 20);
    let upMsg = "";
    while (p.exp >= 100 && p.lv < 15) {
      p.exp -= 100;
      p.lv++;
      upMsg = `，升至 Lv${p.lv}！`;
    }
    L(`喂食「${p.n}」${nm(foodKey)}，亲密度${p.intimacy}%${upMsg}`, "g");
    ui();
  };

  W.evolvePet = function (pid) {
    let pets = ensurePets(), p = pets.find((x) => x.id === pid);
    if (!p) return;
    let spInfo = PET_SPECIES[p.sp] || PET_SPECIES["赤焰幼狐"];
    let reqLv = p.stage === 1 ? 5 : 10;
    if (p.stage >= 3) return L(p.n + "已进化至圣兽终极形态！", "mu"), ui();
    if (p.lv < reqLv) return L(`血脉进阶需灵兽达到 Lv${reqLv}（当前 Lv${p.lv}）。`, "r"), ui();
    let coreKey = Object.keys(G.inv).filter((k) => k[0] === "c" && tk(k) >= p.stage).sort((a, b) => tk(a) - tk(b))[0];
    let costG = p.stage * 350;
    if (!coreKey) return L(`进阶需消耗至少 ${NUM[p.stage]}阶妖丹×1。`, "r"), ui();
    if (G.g < costG) return L(`启灵进阶需灵石${fm(costG)}。`, "r"), ui();
    dec(coreKey, 1);
    G.g -= costG;
    recordEcon("out", "灵兽血脉进阶", costG);
    let oldN = p.n;
    p.stage++;
    p.n = spInfo.stages[p.stage - 1] || p.n;
    p.maxLife = (p.maxLife || 150) + 120;
    p.life = p.maxLife;
    ensurePets();
    L(`【灵兽进化】天地灵气灌注，「${oldN}」蜕变觉醒为${p.stage}阶灵兽【${p.n}】！助战威力暴涨！`, "g");
    addBio("灵兽进化", `培养「${oldN}」完成血脉蜕变，化形【${p.n}】。`);
    ui();
  };

  W.setActivePet = function (pid) {
    ensurePets();
    let p = G.pets.find((x) => x.id === pid);
    if (!p) return;
    G.activePet = pid;
    ensurePets();
    L(`已切换出战灵兽为【${p.n}】！`, "g");
    ui();
  };

  /* 每月推进洞府灵田周期与灵兽状态 */
  W.tickCaveAndPetMonth = function () {
    if (!G) return;
    if (G.df) {
      let d = ensureCave(), matured = 0;
      let isSpring = typeof curSeason === "function" && curSeason() === "春";
      d.plots.forEach((pl) => {
        if (pl.grow < 6) pl.grow++;
        if (pl.grow >= 6 && d.autoHarvest) {
          let qty = 1 + Math.floor(d.lv / 2) + (isSpring ? 1 : 0);
          add("h:" + pl.t, qty);
          pl.grow = 0;
          pl.t = Math.min(8, RT());
          matured += qty;
        }
      });
      if (matured > 0) L(`【洞府自动收获】灵田成熟，自动采收灵药×${matured}${isSpring ? "（春季丰产增收）" : ""}并重播灵种。`, "g");
      if ((d.rooms.guard || 0) >= 1 && ch(0.04)) {
        let g = 40 + RT() * 60;
        G.g += g;
        recordEcon("in", "洞府访客赠礼", g);
        L(`【洞府来客】故友循禁制传讯造访你洞府，留下一袋灵石 ${fm(g)} 聊表心意。`, "mu");
      }
    }
    let ap = activePetObj();
    if (ap) {
      if ((ap.life || 0) > 0) ap.life = Math.max(0, ap.life - 0.1);
      ap.exp = (ap.exp || 0) + 4;
      if (ap.exp >= 100 && ap.lv < 15) {
        ap.exp -= 100;
        ap.lv++;
        L(`【灵兽成长】你的灵兽「${ap.n}」日常吐纳有成，升至 Lv${ap.lv}！`, "g");
      }
    }
  };

  W.dfUI = function () {
    let d = G.df, a = [], h = d && d.loc === G.loc;
    let pets = ensurePets();
    let segs = `<div class="seg">${["洞府总览", "功能房间", "灵田药圃", "灵兽苑"].map((n, i) => `<span class="${dfTab === i ? "on" : ""}" data-i="${act(() => { dfTab = i; ui(); })}">${n}</span>`).join("")}</div>`;

    if (!d && dfTab !== 3) {
      return [segs + `<div class="cd"><b>洞府与灵兽苑</b><br>你尚无洞府。可在任一非宗门之地开辟（行动页「开辟洞府」）。<br><small>洞府内闭关修炼加成，可建功能房间、永久聚灵阵、周期灵田，也可在灵兽苑收服培育助战灵兽！</small></div>`, [["切换灵兽苑", () => { dfTab = 3; ui(); }], ["返回", () => goBack()]]];
    }

    if (dfTab === 3) {
      let ap = activePetObj();
      let p = segs + `<div class="cd"><b>灵兽苑</b>（${pets.length}/5）<br><small>出战灵兽每回合至多助战出手一次并触发血脉绝技。${ap ? `<br>当前出战：<b class="ac">${ap.n}</b>（${ap.stage}阶 Lv${ap.lv} · 亲密${ap.intimacy}% · 寿元${Math.ceil(ap.life)}年）` : "尚未收服灵兽。"}</small></div>` +
        (pets.map((pt) => {
          let spInfo = PET_SPECIES[pt.sp] || PET_SPECIES["赤焰幼狐"], actOn = pt.id === G.activePet;
          return `<div class="row${actOn ? " sel" : ""}"><b>${actOn ? "★ " : ""}${pt.n} <small class="tg">${pt.stage}阶·Lv${pt.lv}</small></b>` +
            `<small>${spInfo.skN} · 亲密${pt.intimacy}% · 经验${pt.exp}% · 寿${Math.ceil(pt.life)}/${pt.maxLife}</small><br>` +
            `<span class="tg" data-i="${act(() => feedPet(pt.id))}">喂食(+经验/寿)</span> ` +
            `${pt.stage < 3 ? `<span class="tg" data-i="${act(() => evolvePet(pt.id))}">进阶(${pt.stage === 1 ? "Lv5" : "Lv10"})</span> ` : ""}` +
            `${actOn ? "<i>出战中</i>" : `<span class="tg" data-i="${act(() => setActivePet(pt.id))}">设为主战</span>`}` +
            `</div>`;
        }).join("") || `<div class="cd"><small>空空如也，可寻觅收服第一只伴生灵兽。</small></div>`);
      a.push([`寻觅收服灵兽(${150 + pets.length * 100}灵石)`, capturePet, pets.length >= 5], ["返回行动", () => { tab = 0; ui(); }]);
      return [p, a];
    }

    ensureCave();
    let y = YR(), hv = d.y !== y;
    let sBon = (d.rooms && d.rooms.spirit ? d.rooms.spirit * 6 : 0);

    if (dfTab === 1) {
      let p = segs + `<div class="cd"><b>${d.loc}·洞府功能房间</b><br><small>升级各功能房间可提供跨全图工坊与闭关永久加成。</small></div>` +
        Object.entries(CAVE_ROOMS).map(([k, info]) => {
          let lv = d.rooms[k] || 0, c = Math.floor(160 * 1.85 ** lv);
          return `<div class="row" ${lv >= info.max ? "" : `data-i="${act(() => upgradeCaveRoom(k))}"`}><b>${info.n} Lv${lv}/${info.max}</b><small>${info.d}${lv < info.max ? ` · 扩建需${fm(c)}灵石` : "（满级）"}</small><i>${lv >= info.max ? "满级" : "扩建 ›"}</i></div>`;
        }).join("");
      return [p, [["返回行动", () => { tab = 0; ui(); }]]];
    }

    if (dfTab === 2) {
      let p = segs + `<div class="cd"><b>灵田药圃</b> · ${d.autoHarvest ? "<b class='g'>自动收割补种：开启</b>" : "手动收割模式"}<br><small>灵田每 6 个月成熟一茬，开启自动收获会在时间流转时自动入库并补种。</small></div>` +
        d.plots.map((pl, idx) => {
          let ready = pl.grow >= 6;
          return `<div class="row${ready ? " sel" : ""}"><b>灵田#${idx + 1} · ${HB[pl.t]}</b><small>生长进度 ${pl.grow}/6 月</small>` +
            (ready ? `<span class="tg" data-i="${act(() => harvestPlot(idx))}">收获</span>` : `<span class="tg" data-i="${act(() => plantPlot(idx))}">换种(${HB[Math.min(8, RT())]})</span>`) +
            `</div>`;
        }).join("");
      a.push([d.autoHarvest ? "切换：关闭自动收获" : "切换：开启自动收获", () => { d.autoHarvest = d.autoHarvest ? 0 : 1; ui(); }], ["返回行动", () => { tab = 0; ui(); }]);
      return [p, a];
    }

    let p = segs + `<div class="cd"><b>${d.loc}·洞府</b> Lv${d.lv}<br>修炼加成 +${d.lv * 8 + sBon}%（含聚灵室）${d.jl ? "　永久聚灵阵" : ""}<br>年产灵田：${d.lv * 2}株/年${d.lv >= 3 ? "，矿脉：" + (d.lv - 2) + "块/年" : ""}${hv ? "（可领年产）" : "（今年已领）"}<br><small>${h ? "你正身在洞府。" : "你当前位于" + G.loc + "（不在洞府所在地）。"}可将洞府功能房、灵田完整迁址至此。</small></div>`;
    a.push(["领取年产灵药", () => {
      let t = Math.min(8, RT());
      add("h:" + t, d.lv * 2);
      if (d.lv >= 3) add("o:" + t, d.lv - 2);
      d.y = y;
      L("洞府年产收获" + HB[t] + "×" + d.lv * 2 + (d.lv >= 3 ? "、" + OR[t] + "×" + (d.lv - 2) : "") + "。", "g");
      ui();
    }, !h || !hv]);
    a.push(["扩建洞府（" + fm(dfUp()) + "灵石）", () => {
      let c = dfUp();
      if (G.g < c) return L("灵石不足。", "r"), ui();
      G.g -= c;
      recordEcon("out", "洞府扩建", c);
      d.lv++;
      if (mon(0.2)) return;
      L("洞府扩建至" + d.lv + "级。", "g");
      ui();
    }, !h || d.lv >= 6]);
    let q = zNeed("jl");
    a.push(["布永久聚灵阵（" + NUM[q] + "阶旗×8）", () => {
      let t = -1;
      for (let i = q; i < 9; i++) if ((G.inv["q:" + i] || 0) >= 8) { t = i; break; }
      if (t < 0) return L("需" + NUM[q] + "阶或以上阵旗×8。", "r"), ui();
      dec("q:" + t, 8);
      d.jl = 1;
      zx("jl", 6);
      L("你以八面阵旗为基，将聚灵阵刻入洞府地脉，从此永不消散。", "g");
      ui();
    }, !h || d.jl || G.zf.jl == null]);
    if (!h && !LC().sect) {
      let mc = Math.floor(200 * 1.6 ** Math.min(6, RT()));
      a.push([`迁址洞府至${G.loc}(${fm(mc)})`, relocateCave]);
    }
    a.push(["洞府闭关一年", () => cult(12), !h]);
    let daos = Object.keys(FEM_LOOKS).filter((id) => fv(id) >= 110 || (G.f && G.f["dao_" + id]) || (G.rs && G.rs.dao && G.rs.dao.includes(id)));
    if (h && daos.length >= 1) {
      a.push([`🔥 洞府温泉共浴（${daos.length}位红颜共修）`, () => {
        if (mon(0.5)) return;
        let names = daos.map((id) => (NPC[id] && NPC[id].n) || (EXTRA_FEMALES[id] && EXTRA_FEMALES[id].n)).filter(Boolean).join("、");
        let expG = Math.floor(NEED() * (0.35 + daos.length * 0.15) * ((G.con === "纯阳圣体" || G.con === "合欢魔种") ? 1.5 : 1));
        gx(expG);
        G.hp = HP();
        G.mp = MP();
        daos.forEach((id) => af(id, 5));
        L(`【灵泉共修】你与【${names}】在洞府灵泉中并肩调息，水汽氤氲，真元交融，修为精进 ${fm(expG)} 点！`, "g");
        dg = nd(`<b>洞府暖玉灵泉 · 群芳共修</b><br>竹帘低垂，灵泉雾气在石灯旁缓缓浮动。<b>${names}</b>各自解下外袍入水，与你隔着一臂距离并肩而坐。她们替你拢好湿发，你为她们递上温茶，水声与低低的笑语交织。灵力随泉温在众人经脉间流转，收功时谁也不肯先上岸。<br><br><small class="g">全员好感+5！修为 +${fm(expG)}！气血灵力全满！</small>`);
        ui();
      }]);
    }
    a.push(["弃置洞府", () => { if (confirm("确定弃置洞府？")) { G.df = null; L("你封闭了洞府。", "mu"); } ui(); }], ["返回", () => goBack()]);
    return [p, a];
  };
})(window);
