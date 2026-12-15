// v2.0「装备」面板：适配小米 14 横屏的 6 槽人物装备图 + 单件独门妙用 + 套装件数进度条与神兵绝技解放提示
import { svgSlotIcon } from "./items.js";
import { ARMOR_SETS, GEAR_SLOTS, SLOT_NAMES, setProgress, armorEffects } from "./armor-sets.js";
import { spiritLocked, specialOf, RUYI_U } from "./special-weapons.js";
import { calcEquipStats } from "./equip.js";

let curSlot = "w";
export function equipPanelSlot(s) { if (s && GEAR_SLOTS.includes(s)) curSlot = s; return curSlot; }

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const SLOT_HINT = { w: "决定修行路线与普攻形态", head: "头冠 · 束发冠帽", a: "衣甲 · 道袍胸甲披风", legs: "下裳 · 裤裙腿甲", feet: "鞋履 · 战靴步履", b: "法宝 · 周身悬浮护主" };

export function renderEquipPage(G, ctx) {
  const { reopen, EQUIP, curStyle, curStyleId, styleForWeapon, grantGear, switchWeaponSlots, STYLE_LEARN_HINTS, GONGFA, resetRuntime, openRuyi, RUYI_STAGES, ruyiStage } = ctx;
  const S = G.S, acts = [], free = !!G.DEV?.isFree();
  const st = curStyle(S), sid = curStyleId(S), eq = calcEquipStats(S), prog = setProgress(S, EQUIP), { active } = armorEffects(S, EQUIP);
  let body = `<div class="row"><span>修行路线</span><span><b>${esc(st.n)}</b>（普攻 ${st.atk.length} 段）</span></div>`
    + `<div class="row"><span>六槽总加成</span><span>攻+${eq.atk} · 血+${eq.hp} · 灵+${eq.mp} · 减伤${Math.round(eq.def * 100)}% · 暴击${Math.round(eq.crit * 100)}%</span></div>`;

  // —— 人物装备图：左列 头冠/衣甲/下裳 · 中央人物 · 右列 兵器/鞋履/法宝 ——
  const cell = (k) => {
    const it = EQUIP[S.eq[k]], i = acts.length, set = it?.setId && ARMOR_SETS[it.setId];
    acts.push(() => { curSlot = k; reopen(); });
    const dot = set ? `<i style="display:inline-block;width:.6em;height:.6em;border-radius:50%;background:${set.color};margin-right:.25em;vertical-align:middle"></i>` : "";
    return `<button class="op${curSlot === k ? " on" : ""}" data-i="${i}" data-slot="${k}" style="display:flex;align-items:center;gap:.35em;width:100%;padding:.25em .4em;min-height:2.6em">`
      + `${svgSlotIcon(it?.ic || "armor")}<span style="display:flex;flex-direction:column;line-height:1.2;min-width:0"><small>${SLOT_NAMES[k]}</small>`
      + `<b style="font-weight:normal;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:8.5em">${dot}${esc(it ? it.n.replace(/^传奇 · |^名宝·|^名宝 · /, "") : "未佩")}</b></span></button>`;
  };
  const fig = `<svg viewBox="0 0 60 100" style="width:100%;max-height:7.5em" aria-hidden="true"><circle cx="30" cy="14" r="9" fill="#e9d4b4" stroke="#1c1816" stroke-width="2"/>`
    + `<path d="M18,26 L42,26 L46,58 L40,96 L20,96 L14,58 Z" fill="#f2f0ea" stroke="#1c1816" stroke-width="2"/><path d="M24,27 L36,52" stroke="#4a7fb5" stroke-width="3"/>`
    + `<rect x="17" y="47" width="26" height="5" fill="#2f5f8f"/></svg>`;
  body += `<div class="eq6" style="display:grid;grid-template-columns:1fr 5.2em 1fr;gap:.35em;align-items:center;margin:.5em 0">`
    + `<div style="display:flex;flex-direction:column;gap:.3em">${cell("head")}${cell("a")}${cell("legs")}</div>`
    + `<div style="text-align:center">${fig}</div>`
    + `<div style="display:flex;flex-direction:column;gap:.3em">${cell("w")}${cell("feet")}${cell("b")}</div></div>`;

  // —— 神兵阶梯：当前兵刃的器灵槽占用与齐套解放提示 ——
  const sp = specialOf(S), isRuyi = S.eq.w === "w_ruyi";
  if (sp || isRuyi) {
    const lockTxt = ["q", "e", "u"].map((k) => `${k.toUpperCase()}:${spiritLocked(S, k) ? "器灵" : "自由"}`).join(" · ");
    const setId = Object.keys(ARMOR_SETS).find((id) => ARMOR_SETS[id].weapon === S.eq.w);
    const hint = setId ? `集齐【${ARMOR_SETS[setId].n}】解放 ${ARMOR_SETS[setId].unlock.toUpperCase()} 绝技《${ARMOR_SETS[setId].unlockName}》` : "高阶神兵单持即开双器灵技";
    body += `<div class="row"><span>神兵阶梯</span><span>${lockTxt}</span></div><p><small>${hint}${isRuyi && spiritLocked(S, "u") ? ` · 已解放《${RUYI_U.n}》` : ""}</small></p>`;
  }
  if (S.ruyi >= 1 || free) {
    const curR = RUYI_STAGES[ruyiStage(S)], rk = acts.length;
    acts.push(() => openRuyi());
    body += `<div class="li">${svgSlotIcon("rod")}<div><b>成长奇兵 · ${curR.n}（第 ${curR.stage} 阶）</b><br><small>器灵 Q/E 双技 · 齐天套齐套解放 U 槽法天象地</small></div><button class="op" data-i="${rk}">神兵谱</button></div>`;
  }

  // —— 套装进度：已穿戴的套装显示件数进度条与阶梯激活 ——
  const shown = Object.keys(prog);
  if (shown.length) body += `<p style="margin-top:.5em"><b class="tag">套装共鸣</b></p>`;
  for (const id of shown) {
    const s = ARMOR_SETS[id], n = prog[id], tot = s.pieces.length, pct = Math.round(n / tot * 100);
    body += `<div class="set-prog" data-set="${id}" style="margin:.25em 0 .45em"><div class="row" style="border:0;padding:0"><span><i style="display:inline-block;width:.7em;height:.7em;background:${s.color};border:1px solid #1c1816;margin-right:.3em;vertical-align:middle"></i><b>${esc(s.n)}</b></span><span>${n} / ${tot} 件</span></div>`
      + `<div style="height:.45em;background:#d8ccb4;border:1px solid #1c1816"><div style="height:100%;width:${pct}%;background:${s.color}"></div></div>`;
    for (const need of Object.keys(s.tiers).map(Number).sort((a, b) => a - b)) {
      const on = active.includes(id + ":" + need);
      body += `<small style="display:block;${on ? "" : "opacity:.55"}">${on ? "✦" : "◇"} ${need} 件：${esc(s.tiers[need].d)}</small>`;
    }
    body += `</div>`;
  }

  // —— 当前槽位可选装备 ——
  body += `<p style="margin-top:.6em"><b class="tag">${SLOT_NAMES[curSlot]} · ${SLOT_HINT[curSlot]}</b></p>`;
  const list = (free ? Object.keys(EQUIP) : S.gear).filter((id) => EQUIP[id] && EQUIP[id].slot === curSlot);
  if (!list.length) body += `<p><small>尚无此类装备（可通过支线奇遇、铁匠铺、宗门、黑市与首领掉落获得）。</small></p>`;
  for (const id of list) {
    const it = EQUIP[id], on = S.eq[curSlot] === id, k = acts.length, slot = curSlot;
    const canOff = slot === "b";
    acts.push(() => {
      if (G.S !== S || (on && !canOff)) return;
      if (!S.gear.includes(id)) {
        if (!free) return;
        if (id === "w_ruyi") S.ruyi ||= 1;
        grantGear(S, id, false);
      }
      const prevSid = curStyleId(S);
      S.eq[slot] = on && canOff ? null : id;
      if (slot === "w" && it.style) { S._lastSlotSid = it.style; switchWeaponSlots(S, prevSid, it.style); }
      resetRuntime();
      G.onEquipChange();
      if (S.eq[slot]) {
        const hasSchoolGf = !it.style || it.special || it.style === "rod" || Object.keys(GONGFA).some((gk) => S.gf && S.gf[gk] && GONGFA[gk].school === it.style);
        const hint = !hasSchoolGf && STYLE_LEARN_HINTS[it.style] ? ` · 尚未习本系功法（${STYLE_LEARN_HINTS[it.style]}）` : "";
        G.ui.toast(`装备 · ${it.n}${it.style ? `（普攻切换为${styleForWeapon(id).n}${hint}）` : ""}`);
      } else G.ui.toast(`卸下 · ${it.n}`);
      reopen();
    });
    const set = it.setId && ARMOR_SETS[it.setId];
    const tag = it.style ? ` <span class="tag">[${esc(styleForWeapon(id).n)}]</span>` : set ? ` <span class="tag">[${esc(set.n)}]</span>` : "";
    body += `<div class="li" data-item="${id}">${svgSlotIcon(it.ic)}<div><b>${esc(it.n)}</b>${tag}<br><small>${esc(it.d)}</small></div>`
      + `<button class="op${on ? " on" : ""}" data-i="${k}">${on ? (canOff ? "卸下" : "已佩") : S.gear.includes(id) ? "装备" : "调试领取"}</button></div>`;
  }
  return { body, acts };
}
