/* ==== js/ui/battle.js ==== */
/**
 * @file battle.js
 * @description 策略战斗界面渲染（敌我五行、Boss阶段、状态气泡、流派资源、技能冷却）
 */
(function (W) {
  "use strict";

  const FX_LABEL = {
    burn: ["灼烧", "bad"],
    poison: ["中毒", "bad"],
    bleed: ["流血", "bad"],
    break: ["破甲", "bad"],
    freeze: ["冰冻", "ctl"],
    stun: ["眩晕", "ctl"],
    mind: ["心魔", "bad"],
    shield: ["护盾", "buf"],
    dodge: ["身法", "buf"]
  };

  function renderFxTags(fxObj) {
    if (!fxObj) return "";
    let tags = Object.entries(fxObj).map(([k, v]) => {
      let info = FX_LABEL[k] || [k, ""];
      let extra = k === "shield" && v && v.v ? `(${fm(v.v)})` : "";
      return `<span class="st-tag ${info[1]}">${info[0]}${extra}·${v.t || 1}</span>`;
    });
    return tags.length ? `<div class="st-tags">${tags.join("")}</div>` : "";
  }

  W.battleUI = function () {
    let e = G.e;
    if (!e) return ["", []];
    let po = pathObj();
    let resLine = po && po.res
      ? `　<b class="ac">${po.res} ${e.res || 0}/${po.maxRes || 5}</b>`
      : "";
    let phaseBadge = e.bm ? ` <span class="tg">${e.phase === 3 ? "三阶段·终极" : e.phase === 2 ? "二阶段·狂暴" : "一阶段"}</span>` : "";
    let elemBadge = e.elem && e.elem !== "无" ? ` <span class="tg">${e.elem}行</span>` : "";
    let asN = e.k === "n" && asList().length ? "　助战：" + asList().map((x) => NPC[x.id].n).slice(0, 3).join("、") : "";

    let fc = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px">` +
      `<div class="cd fc bf bf-p" id="bf-p" style="margin:0;padding:7px 8px"><b class="g">🛡 ${G.n}</b>${resLine}` +
      `${bar(G.hp, HP(), "#2f7d4f")}` +
      `<small>血 ${fm(G.hp)}/${fm(HP())}<br>灵 ${fm(G.mp)}/${fm(MP())}` +
      `${G.buff > 0 ? " · <b class='g'>护体</b>" : ""}${e.z ? " · " + FM[e.z].n : ""}${G.f.pet ? "<br>灵宠:" + G.f.pet : ""}${asN ? "<br>" + asN.trim() : ""}</small>` +
      `${e.pFx && Object.keys(e.pFx).length ? "<div class='st-tags'>" + renderFxTags(e.pFx) + "</div>" : ""}</div>` +
      `<div class="cd fc bf bf-e" id="bf-e" style="margin:0;padding:7px 8px"><b class="r">⚔ ${e.n}</b>${elemBadge}${phaseBadge}` +
      `${bar(e.hp, e.mh, "#b5483a")}` +
      `<small>血 ${fm(e.hp)}/${fm(e.mh)}<br>攻${Math.floor(e.at)} · 防${Math.floor(e.df)}` +
      `${e.ch ? "<br><b class='r'>⚠蓄力重击中!</b>" : ""}${e.en ? " · 狂怒" : ""}${e.tr > 0 ? " · 困" + e.tr + "回合" : ""}</small>` +
      `${e.eFx && Object.keys(e.eFx).length ? "<div class='st-tags'>" + renderFxTags(e.eFx) + "</div>" : ""}</div>` +
      `</div>`;

    let a = [
      ["普通攻击", () => ac("a"), false, { sub: po && po.res ? `免费 · +1${po.res}` : "不耗灵力", cls: "btn-atk" }],
      ["⚡智能自动", () => autoFight(), false, { sub: e.bm ? "自动3回合" : "自动至分胜负", cls: "btn-primary" }]
    ];

    G.tc.forEach((t) => {
      let d = T[t];
      if (!d || d.cat === "心法" || d.cat === "合击") return;
      let cd = (e.cds && e.cds[t]) || 0;
      let cost = typeof skillCost === "function" ? skillCost(t) : d.c;
      let lackMp = G.mp < cost;
      let lackRes = d.resCost && (e.res || 0) < d.resCost;
      let forbid = d.x && e.k !== "n";
      let br = G.tbk && G.tbk[t] ? (G.tbk[t] === "a" ? "·破" : "·灵") : "";
      let mainLbl = (d.elem && d.elem !== "无" ? `[${d.elem}]` : "") + t + br;
      let subParts = [];
      if (cd > 0) subParts.push(`冷却${cd}回合`);
      else {
        if (d.m) subParts.push(`×${d.m}`);
        else if (d.h) subParts.push(`回血${Math.round(d.h * 100)}%`);
        else if (d.b) subParts.push("护体减伤");
        else if (d.x) subParts.push("遁走");
        subParts.push(`${cost}灵`);
        if (d.resCost && po) subParts.push(`耗${d.resCost}${po.res}`);
        else if (d.resGain && po) subParts.push(`+${d.resGain}${po.res}`);
      }
      a.push([mainLbl, () => ac("t", t), cd > 0 || lackMp || lackRes || forbid, { sub: subParts.join(" · "), cls: "btn-skill el-" + ({ 金: "j", 木: "m", 水: "s", 火: "h", 土: "t", 雷: "l" }[d.elem] || "w") + (d.resCost ? " btn-burst" : "") }]);
    });

    zBtn(a, e);
    if (W.IntimacyModule) IntimacyModule.combatButtons(a, e);
    if (hk()) {
      let healCnt = Object.entries(G.inv).reduce((s, [k, v]) => s + (k.startsWith("d:回春:") ? v : 0), 0);
      a.push(["回春丹", () => ac("p"), false, { sub: `余${healCnt}枚 · 回血50%` }]);
    }
    a.push(["逃跑", () => ac("f"), e.k !== "n" && !e.xr, { sub: e.k !== "n" && !e.xr ? "天劫不可逃" : "脱离战斗", cls: "btn-ghost" }]);

    return [fc, a];
  };
})(window);
