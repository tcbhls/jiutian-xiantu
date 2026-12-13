// 任务列表、人物头标和脚下指引共用同一份进度。
import { QUESTS } from "./data.js";
import { taskProgress } from "./sect.js";
import { bagCount } from "./items.js";

export function missionLog({ S, DG, WAR }) {
  if (WAR?.active()) return WAR.status();
  let out = "";
  for (const id in QUESTS) { const st = S.q[id]; if (st == null || st === "done") continue; const q = QUESTS[id], s = q.steps[st]; const d = typeof s.d === "function" ? s.d(S) : s.d; out += `<div><b>${q.side ? "支线" : "主线"} · ${q.n}</b><br><small>${d}</small></div>`; }
  const dgs = DG.status(); if (dgs) return dgs;
  const p = S.sect && taskProgress(S); if (p) out += `<div><b>宗门 · ${p.T.n}</b><br><small>${p.T.d}（${p.have}/${p.need}）${p.ok ? " · 可交付" : ""}</small></div>`;
  if (S.flags.chapter5) out = "<b>第五章 · 七十二峰长明</b><br><small>" + (S.flags.c5Grade || "青云护山告捷") + "</small>" + out;
  if (!out && S.flags.chapter4) out = `<b>第四章 · 百城风云</b><br><small>青云镇守城告捷 · 持令牌追查血煞余党</small>`;
  if (!out && S.flags.chapter3) out = `<b>第三章 · 东海蓬莱</b><br><small>东海潮平 · 持海盟密函待赴中州</small>`;
  else if (!out && S.flags.chapter1) out = `<b>第一章 完</b><br><small>自由游历中</small>`;
  return out;
}

export function updateMarkers({ S, npcs, mapId, C3, C4, C5, WAR }) {
  const want = {};
  for (const id in QUESTS) { const st = S.q[id]; if (st == null || st === "done") continue; const s = QUESTS[id].steps[st]; if (s.done && !s.done(S)) continue; const at = s.at && s.at(); if (!at || (s.map || "town") !== mapId) continue; for (const n of npcs) if (Math.hypot(n.x - at[0], n.z - at[1]) < 0.3) want[n.id] = QUESTS[id].side ? "？" : "！"; }
  if (S.q.s1 == null && S.q.m1 !== 0 && mapId === "town") want.lsn = want.lsn || "？";
  if (mapId === "town") {
    if (!S.flags.wthSaved) { want.wth = want.wth || "？"; if (S.q.sq_wth == null) want.swl = want.swl || "？"; }
    if (S.q.m2 === "done" && S.q.sq_zdc == null && !S.flags.zdcDone) want.zdc = want.zdc || "？";
    if (S.realm >= 1 && S.q.sq_han == null) want.han = want.han || "？";
    if (!S.frg) want.wts = want.wts || "？";
    if ((!S.ruyi && S.q.sq_ruyi == null) || (S.q.sq_ay == null && !S.flags.ayDone)) want.ay = want.ay || "？";
    if ((S.ruyi >= 1 && !S.flags.sxcIdRuyi) || !S.flags.sxcSketch || (S.ruyi === 1 && bagCount(S, "ruyi_mat1") > 0)) want.sxc = want.sxc || "？";
  } else if (mapId === "sect") {
    if (!S.flags.art_mage) want.msz = want.msz || "？";
    if (!S.flags.art_saber && !S.flags.art_body) want.wsx = want.wsx || "？";
    if (S.sect && S.sect.joined && S.q.sq_lin == null) want.dz1 = want.dz1 || "？";
    if ((S.ruyi >= 1 && !S.flags.sxcIdRuyi) || !S.flags.sxcSketch || (S.ruyi === 2 && bagCount(S, "ruyi_mat2") > 0) || (S.ruyi === 3 && bagCount(S, "ruyi_mat3") > 0)) want.sxc_s = want.sxc_s || "？";
  }
  if (mapId === "sea") {
    if (!S.flags.jwyMet) want.jwy = "？";
    if (S.q.sq_ay_sea !== "done") want.ay_sea = "？";
  }
  if (mapId === "penglai") {
    if (!S.flags.dsouDone) want.dsou = "？";
    if (S.flags.cellarMet && !S.flags.lzwSeaDone) want.lzw_pl = "？";
    if (!S.flags.c3_bond) want.ycs_pl = "？";
  }
  for (const n of npcs) {
    const id=n.d.relId || n.id;
    const absent=WAR?.active() || WAR?.deployed(id) || C5?.hidden(n.id) || C4.hidden(n.id) || n.d.hidden?.(S) ||
      (id==="ycs" && C3.defending()) || (id==="jxm" && C3.engaged("revenge"));
    // 停用原地模型和头标。若同游者仍有原址剧情，可由跟随者在该处接话。
    n.withParty=!absent && S.comp===id;
    n.a.root.visible=n.label.on=!absent && !n.withParty;
    n.label.e.querySelector("i").textContent=want[n.id] || "";
  }
}

export function mainTarget(S,mapId) {
  let first = null;
  for (const id in QUESTS) {
    const q = QUESTS[id], st = S.q[id];
    if (q.side || st == null || st === "done") continue;
    const step = q.steps[st];
    if (!step?.at) continue;
    const goal = { at:step.at(), map:step.map || "town" };
    if (goal.map === mapId) return goal;
    first ||= goal;
  }
  return first;
}
