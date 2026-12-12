/* ==== js/ui/inventory.js ==== */
/**
 * @file inventory.js
 * @description 背包（分类、搜索、排序、批量出售）、物品/法器详情与存档管理界面
 */
(function (W) {
  "use strict";

  W.catOf = (k) => (k[0] === "d" ? "丹药" : k[0] === "q" ? "阵旗" : "材料");

  /* 防买卖循环套利卖出价：严格低于宗门最低七五折买入价 */
  W.sellP = (k) => {
    if (k && k[0] === "d") {
      let [, ty, c] = k.split(":");
      return Math.floor((PB[ty] || 40) * 1.9 ** (+c || 0) * 0.45);
    }
    return Math.floor(pr(k) * 0.55);
  };

  W.gDesc = (g) => {
    let base = (g.s === "w" ? "飞剑" : g.s === "a" ? "宝甲" : "法宝") + "·" + NUM[Math.min(8, g.t)] + "阶·" + ["凡", "灵", "宝", "仙"][g.q] + "品　威力" + fm(g.v);
    if (g.e) base += "　+" + g.e;
    if (g.u != null) base += "　器灵Lv" + (g.l || 0);
    if (g.gem && typeof GEMS !== "undefined" && GEMS[g.gem]) base += "　💎" + GEMS[g.gem].n.slice(0, 2);
    return base;
  };
  W.gTr = (g) => (g.u != null && ART[g.u] ? Object.entries(ART[g.u].tr).map(([k, v]) => (TRN[k] || k) + Math.round(v * (1 + 0.2 * (g.l || 0)) * 100) + "%").join(" ") : "");
  /* 改为 gearAf，避免覆盖 npc.js 的全局赠礼好感函数 gAf */
  W.gearAf = (g) => (Array.isArray(g.af) && g.af.length ? g.af.map((x) => (TRN[x.k] || x.k) + "+" + Math.round(x.v * 100) + "%").join(" · ") : "");

  /* ---------- 背包 (tab == 2) ---------- */
  W.invUI = function () {
    let C = ["全部", "丹药", "法器", "材料", "阵旗", "功法"];
    let qStr = (invQ || "").trim().toLowerCase();
    let p = `<div class="seg">${C.map((c) => `<span class="${c === invC ? "on" : ""}" data-i="${act(() => { invC = c; ui(); })}">${c}</span>`).join("")}<span data-i="${act(() => { invS = (invS + 1) % 3; ui(); })}">⇅${["阶数", "数量", "名称"][invS]}</span></div>` +
      `<div class="search-wrap"><input id="invSearch" class="search-bar" type="text" placeholder="搜索物品、法器、套装或功法名称…" value="${(invQ || "").replace(/"/g, "&quot;")}" oninput="onInvSearch(this)">${invQ ? `<button class="search-clr" onclick="invQ='';ui()">清空</button>` : ""}</div>`;
    let a = [], sh = LC().shop, rows = [];

    const matchQ = (txt) => !qStr || String(txt || "").toLowerCase().includes(qStr);

    if (invC === "全部" || invC === "法器") {
      let eq = ["w", "a", "b"].map((s) => G.eq[s]).filter((x) => x && matchQ(x.n));
      if (eq.length) {
        rows.push(`<div class="sub">已装备</div>` + eq.map((g) => `<div class="row" data-i="${act(() => { idt = { g: g.id }; ui(); })}"><b class="q${g.q}">${g.n}${g.natal ? "★" : ""}</b><small>${gDesc(g)}${gearAf(g) ? "<br>" + gearAf(g) : ""}</small><i>装备中</i></div>`).join(""));
      }
      let gp = {};
      G.gear.forEach((g) => {
        if (!matchQ(g.n)) return;
        let k = g.n + "|" + g.v + "|" + (g.e || 0) + "|" + (g.l || 0) + "|" + (g.gem || "") + "|" + gearAf(g) + "|" + (g.lk ? 1 : 0);
        (gp[k] = gp[k] || []).push(g);
      });
      let gl = Object.values(gp).sort((x, y) => invS === 2 ? x[0].n.localeCompare(y[0].n) : invS === 1 ? y.length - x.length : (y[0].t - x[0].t) || (y[0].v - x[0].v));
      let br = bagResonance();
      if (gl.length || (!qStr && G.gear.length > 0)) {
        rows.push(`<div class="sub">法器囊（${G.gear.length}/80 · 温养共鸣：攻+${fm(br.at)} 防+${fm(br.df)} 血+${fm(br.hp)}）</div>` +
          gl.map((gs) => {
            let g = gs[0];
            return `<div class="row" data-i="${act(() => { idt = { g: g.id }; ui(); })}"><b class="q${g.q}">${g.lk ? "🔒" : ""}${g.n}</b><small>${gDesc(g)}${gearAf(g) ? " · " + gearAf(g) : ""}</small><i>${gs.length > 1 ? "×" + gs.length : ""}</i></div>`;
          }).join(""));
      }
    }

    if (invC === "功法") {
      let tcFiltered = G.tc.filter((t) => matchQ(t));
      let zfFiltered = Object.keys(G.zf).filter((k) => matchQ(FM[k].n));
      let cbs = typeof activeTechCombos === "function" ? activeTechCombos() : [];
      if (cbs.length) {
        rows.push(`<div class="sub">已激活羁绊</div><div class="cd"><small>${cbs.map((c) => `<b>${c.n}</b>：${c.desc}`).join("<br>")}</small></div>`);
      }
      rows.push(`<div class="sub">已习功法与术法</div>` +
        (tcFiltered.map((t) => {
          let sk = T[t], br = G.tbk && G.tbk[t] ? ` · ★${TECH_BRANCHES[G.tbk[t]].n}` : "";
          let tierNm = typeof skillTierName === "function" ? skillTierName(t) : (sk && sk.cat || "功法");
          let desc = sk ? (sk.cat === "心法" ? `[心法] ${sk.d}` : `[${tierNm}${sk.hidden ? "·隐藏" : ""}] ${(sk.elem && sk.elem !== "无" ? sk.elem + "行·" : "") + (sk.m ? "伤害×" + sk.m : sk.h ? "回复" : sk.b ? "护体" : "遁术") + "·耗灵" + (typeof skillCost === "function" ? skillCost(t) : sk.c) + (sk.cd ? "·CD" + (typeof skillCd === "function" ? skillCd(t) : sk.cd) : "")}${br}`) : "";
          return `<div class="row"><b>《${t}》Lv${ML(t)}</b><small>${desc}</small></div>`;
        }).join("") || `<div class="row"><small>无匹配功法</small></div>`) +
        `<div class="sub">已习阵法</div>` +
        (zfFiltered.map((k) => `<div class="row"><b>${FM[k].n} Lv${ZL(k)}</b><small>${FM[k].d}</small></div>`).join("") || `<div class="row"><small>无</small></div>`));
    }

    let ks = Object.keys(G.inv).filter((k) => (invC === "全部" || catOf(k) === invC) && matchQ(nm(k)));
    ks.sort((x, y) => invS === 1 ? G.inv[y] - G.inv[x] : invS === 2 ? nm(x).localeCompare(nm(y)) : (tk(y) - tk(x)) || x.localeCompare(y));
    ["丹药", "材料", "阵旗"].forEach((c) => {
      let kk = ks.filter((k) => catOf(k) === c);
      if (kk.length) {
        rows.push(`<div class="sub">${c}</div>` + kk.map((k) =>
          `<div class="row" data-i="${act(() => { idt = { k }; ui(); })}"><b>${G.lk[k] ? "🔒" : ""}${nm(k)}</b><small>${c === "丹药" ? PILL[k.split(":")[1]] || "" : c === "阵旗" ? "布阵所需" : k[0] === "c" ? "祭炼、镶嵌、锻造法宝" : "炼丹、锻造、重铸、淬炼"}</small><i>×${G.inv[k]}</i></div>`
        ).join(""));
      }
    });

    p += rows.join("") || `<div class="cd">空空如也</div>`;
    a.push(["一键整理", () => {
      Object.keys(G.inv).forEach((k) => { if (!G.inv[k] || G.inv[k] <= 0) delete G.inv[k]; });
      G.gear.sort((x, y) => (y.q - x.q) || (y.t - x.t) || (y.v - x.v));
      let better = G.gear.find((g) => !G.eq[g.s] || g.v > G.eq[g.s].v);
      L("【一键整理】法器囊已按品阶威力重排，杂物已归类清零" + (better ? `；发现更强法器「${better.n}」可点击装备！` : "。"), "g");
      ui();
    }]);
    if (sh) {
      a.push(
        ["一键出售未锁材料", () => {
          let v = 0;
          Object.keys(G.inv).forEach((k) => { if (/^[hoc]:/.test(k) && !G.lk[k]) { v += sellP(k) * G.inv[k]; delete G.inv[k]; } });
          G.g += v;
          if (typeof recordEcon === "function") recordEcon("in", "出售材料", v);
          L("卖出材料，得" + fm(v) + "灵石（已锁定物品保留）。", "g");
          ui();
        }],
        ["一键出售低品法器", () => {
          let v = 0, mx = Math.max(0, ...G.gear.map((g) => g.t));
          G.gear = G.gear.filter((g) => { if (g.lk || g.u != null || g.q >= 2 || g.t >= mx) return true; v += Math.floor(g.v * 6); return false; });
          G.g += v;
          if (typeof recordEcon === "function") recordEcon("in", "出售法器", v);
          L("卖出凡、灵品法器，得" + fm(v) + "灵石（锁定、宝品以上、最高阶保留）。", "g");
          ui();
        }]
      );
    }
    a.push(["返回", () => { tab = 0; ui(); }]);
    return [p, a];
  };

  /* ---------- 物品/法器详情 ---------- */
  W.idtUI = function () {
    let a = [], p, sh = LC().shop;
    if (idt.k) {
      let k = idt.k, n = G.inv[k] || 0;
      if (!n) { idt = null; return null; }
      let [ty, b] = k.split(":");
      p = `<div class="cd"><h3>${nm(k)} ×${n}</h3>${catOf(k)}${ty === "d" ? "：<br>" + (PILL[b] || "") : ""}<br><small>售价 ${fm(sellP(k))}/个${G.lk[k] ? "　🔒已锁定（一键出售会跳过）" : ""}</small></div>`;
      if (ty === "d" && b !== "破境") {
        a.push(["服用", () => use(k)]);
        if (n > 1) a.push(["服用×5", () => use(k, 5)], ["全部服用", () => use(k, n)]);
      }
      if ((ty === "h" && n >= 3) || (ty === "o" && n >= 3)) {
        a.push(["去工坊", () => { idt = null; tab = 3; wsM = ty === "h" ? "a" : "f"; G.wa = +b; ui(); }]);
      }
      a.push([G.lk[k] ? "解锁" : "锁定", () => { if (G.lk[k]) delete G.lk[k]; else G.lk[k] = 1; ui(); }]);
      if (sh && !G.lk[k]) {
        a.push(
          ["出售1个", () => { let v = sellP(k); dec(k); G.g += v; if (typeof recordEcon === "function") recordEcon("in", "出售物品", v); ui(); }],
          ["全部出售", () => { let v = sellP(k) * n; G.g += v; delete G.inv[k]; if (typeof recordEcon === "function") recordEcon("in", "出售物品", v); L("出售" + nm(k) + "×" + n + "，得" + fm(v) + "灵石。", "g"); ui(); }]
        );
      }
    } else {
      let g = gId(idt.g);
      if (!g) { idt = null; return null; }
      let e = isEq(g);
      let afStr = gearAf(g);
      let setInfo = g.set && typeof GEAR_SETS !== "undefined" && GEAR_SETS[g.set] ? GEAR_SETS[g.set] : null;
      let gemInfo = g.gem && typeof GEMS !== "undefined" && GEMS[g.gem] ? GEMS[g.gem] : null;
      let artObj = g.u != null && ART[g.u] ? ART[g.u] : null;

      let curEq = G.eq[g.s];
      let gStat = gs(g);
      let diffHtml = "";
      if (!e) {
        if (curEq) {
          let cStat = gs(curEq);
          let diffs = [["攻击", (gStat.at || 0) - (cStat.at || 0)], ["防御", (gStat.df || 0) - (cStat.df || 0)], ["气血", (gStat.hp || 0) - (cStat.hp || 0)]].filter((d) => d[1] !== 0);
          diffHtml = `<br><small>对比已装备【${curEq.n}】：` + (diffs.length ? diffs.map(([lb, dv]) => `${lb} <b class="${dv > 0 ? "g" : "r"}">${dv > 0 ? "+" + fm(dv) + "↑" : "-" + fm(-dv) + "↓"}</b>`).join(" · ") : "核心属性持平") + `</small>`;
        } else {
          diffHtml = `<br><small class="g">当前该部位尚未穿戴法器，装备即可直接提升战力</small>`;
        }
      }

      p = `<div class="cd"><h3 class="q${g.q}">${g.n}</h3>${gDesc(g)}<br>${e ? "<b>装备中</b>" : ""}` +
        `${gTr(g) ? "<br>器灵：" + gTr(g) : ""}` +
        `${afStr ? "<br><small class='g'>词条：" + afStr + "</small>" : ""}` +
        `${setInfo ? "<br><small class='ac'>套装·" + setInfo.n + "（2件 " + setInfo.d2 + "｜3件 " + setInfo.d3 + "）</small>" : ""}` +
        `${gemInfo ? "<br><small class='g'>灵珠·" + gemInfo.n + "（" + gemInfo.d + "）</small>" : ""}` +
        `${artObj ? "<br><small>" + artObj.d + (artObj.procD ? "<br><b class='ac'>" + artObj.procD + "</b>" : "") + "</small>" : ""}` +
        `<br><small>${g.s === "w" ? "攻击+" + fm(gStat.at) : g.s === "a" ? "防御+" + fm(gStat.df) + "　气血+" + fm(gStat.hp) : "攻击+" + fm(gStat.at) + "　防御+" + fm(gStat.df) + "　气血+" + fm(gStat.hp)}</small>${diffHtml}</div>`;

      if (!e) a.push(["装备", () => { let i = G.gear.indexOf(g); eqp(i); }]);
      else a.push(["卸下", () => { G.eq[g.s] = null; G.gear.push(g); G.hp = Math.min(HP(), G.hp); L("卸下" + g.n + "。"); ui(); }]);
      a.push(["去工坊淬炼·重铸·镶嵌", () => { idt = null; tab = 3; wsM = "e"; G.wsel = g.id; ui(); }], [g.lk ? "解锁" : "锁定", () => { g.lk = g.lk ? 0 : 1; ui(); }]);
      if (e) {
        a.push(["★ 祭炼为本命法宝（可改名）", () => {
          let nmIn = prompt("为你的本命法宝赐名（最多8字）：", g.n);
          if (nmIn && nmIn.trim()) {
            g.n = nmIn.trim().slice(0, 8);
            g.natal = 1;
            G.natalId = g.id;
            L(`你以精血祭炼，将【${g.n}】定为本命法宝，随你斩敌愈多威力愈强！`, "g");
            ui();
          }
        }]);
      }
      if (!e && !g.lk) {
        a.push(["吞噬炼化（化为修为）", () => {
          G.gear.splice(G.gear.indexOf(g), 1);
          let expV = Math.floor((15 + g.v * 2) * (g.u != null ? 3 : 1));
          gx(expV);
          L("你运转功法将【" + g.n + "】炼化吸收，化作 " + fm(expV) + " 点精纯修为！", "g");
          idt = null;
          ui();
        }]);
      }
      if (sh && !e && g.u == null && !g.lk) {
        a.push(["出售（" + fm(g.v * 6) + "）", () => {
          let v = g.v * 6;
          G.gear.splice(G.gear.indexOf(g), 1);
          G.g += v;
          if (typeof recordEcon === "function") recordEcon("in", "出售法器", v);
          L("出售" + g.n + "。", "g");
          idt = null;
          ui();
        }]);
      }
    }
    a.push(["关闭", () => { idt = null; ui(); }]);
    return [p, a];
  };

  /* ---------- 存档与导出 (tab == 6) ---------- */
  W.saveUI = function () {
    let bak = ldAuto(G.slot);
    let p = `<div class="cd"><b>存档管理（槽位 ${G.slot}）</b><br>` +
      `<small>当前版本：v${SCHEMA} · 自动滚动备份：${bak ? `已就绪（${bak.n} · ${Math.floor(18 + (bak.m || 0) / 12)}岁）` : "暂无"}<br>每次行动都会自动保存到本机，支持下载 <code>.json</code> 文件或复制下方代码做离线备份。</small>` +
      `<textarea id="ex" readonly>${exp()}</textarea></div>`;
    let a = [
      ["立即保存", () => { sv(); L("已保存至槽" + G.slot + "（含滚动备份）。", "g"); ui(); }],
      ["下载 .json 存档", () => {
        try {
          let blob = new Blob([JSON.stringify(G)], { type: "application/json;charset=utf-8" });
          let url = URL.createObjectURL(blob);
          let el = document.createElement("a");
          el.href = url;
          el.download = `九天仙途_${G.n || "存档"}_槽${G.slot}.json`;
          document.body.appendChild(el);
          el.click();
          document.body.removeChild(el);
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          L("已导出 .json 存档文件。", "g");
        } catch (e) { L("文件下载受限，请复制存档码。", "mu"); }
        ui();
      }],
      ["复制存档码", () => { let el = $("#ex"); if (el) { el.select(); try { document.execCommand("copy"); L("存档码已复制到剪贴板。", "g"); } catch (e) { L("请手动全选复制文本框内容。", "mu"); } } ui(); }],
      ...(bak ? [["从滚动备份恢复", () => { if (confirm(`确定恢复滚动备份（${bak.n} · ${Math.floor(18 + (bak.m || 0) / 12)}岁）？`)) { G = bak; sv(); tab = 0; L("【存档恢复】已从滚动备份恢复进度。", "g"); ui(); } }]] : []),
      ["返回标题画面", () => { sv(); home(); }],
      ["删除当前存档", () => {
        let curSlot = G.slot || 1;
        if (!confirm(`确定要永久删除槽位 ${curSlot}（${G.n || "无名子"} · ${rn()}）的存档及滚动备份吗？`)) return;
        if (!confirm("再次确认：删除后将无法找回（除非你已导出 .json 或存档码），是否继续？")) return;
        try {
          localStorage.removeItem(SK(curSlot));
          localStorage.removeItem(SK(curSlot) + "_bak");
          localStorage.removeItem("xxD" + curSlot);
        } catch (_) {}
        if (G._svTimer) clearTimeout(G._svTimer);
        G = null;
        home();
      }, false, { cls: "btn-danger" }],
      ["返回", () => goBack()]
    ];
    return [p, a];
  };
})(window);
