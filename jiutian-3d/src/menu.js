// 人物、行囊、功法和地图菜单只读取当前档，不持有跨切档的角色引用。
import { homeAccess, routeOpen } from "./dev-rules.js";
import { REALMS, NPCS, QUESTS } from "./data.js";
import { EQUIP, ensureEquip, curStyle, calcEquipStats } from "./equip.js";
import { spiritSlots, spiritLocked } from "./special-weapons.js";
import { ITEMS, bagAdd, bagList, bagCount, alcLevel, itemIcon, coinIcon } from "./items.js";
import { RANKS, rankOf, taskProgress } from "./sect.js";
import { tierOf, STAGES } from "./relation.js";
import { audioState, setAudio } from "./audio.js";
import { portraitUrl } from "./portrait.js";
import { timeOf, SEASONS } from "./daytime.js";
import { ALTAR } from "./world.js";
import { SECT } from "./map-sect.js";
import { artsPage } from "./movement-page.js";
import { missionLog } from "./objectives.js";

const DEST = [
  { n: "中州 · 天机城观星台", map: "tianji", x: 0, z: 11, face: Math.PI, need: "chapter3" },
  { n: "中州 · 天工城地火桥", map: "tiangong", x: 0, z: 11, face: Math.PI, need: "chapter3" },
  { n: "魔渊 · 血煞裂谷", map:"moyuan", x:0, z:20, face:Math.PI, need:"chapter4" },
  { n: "西陲 · 黄沙城鬼灯巷", map: "huangsha", x: -13, z: 9, face: Math.PI, need: "chapter3" },
  { n: "云顶洞府 · 归云阵", map:"abode", x:0, z:7.8, face:Math.PI },
  { n: "青云镇 · 城门", map: "town", x: 0, z: 15.4, face: Math.PI },
  { n: "青云镇 · 观云灵台", map: "town", x: ALTAR.x - 3.4, z: ALTAR.z + 1.4, face: 0.6 },
  { n: "青云山 · 山门", map: "sect", x: 0, z: 6.2, face: Math.PI, need: "chapter1" },
  { n: "青云山 · 问剑台", map: "sect", x: 0, z: -1.2, face: Math.PI, need: "chapter1" },
  { n: "青云山 · 试炼林", map: "sect", x: SECT.FOREST.x + 3, z: SECT.FOREST.z + 5, face: Math.PI, need: "chapter1" },
  { n: "海外 · 蓬莱仙岛", map: "penglai", x: 0, z: 22, face: Math.PI, need: "penglaiOpen" },
  { n: "东海 · 望潮镇", map: "sea", x: 7, z: 2.5, face: Math.PI, need: "chapter2" }
];
async function flyTo(G,d) {
  const { ui, DG, P, sfx, travel } = G;
  ui.closePanel(); if (DG.active()) return ui.toast("先从阵门离开秘境");
  if (P.combat > 0 || G.inDuel()) return ui.toast("脱战之后才能御剑远行");
  ui.toast("御剑远行 · " + d.n); sfx.fly();
  await travel(d.map, { x: d.x, z: d.z, face: d.face });
}

/* ---------- 菜单（宗门任务榜 / 宝库 / 丹房已拆至 panels.js） ---------- */
function dateText(S) { const t = timeOf(S.clock), m = (t.day - 1) % 12; return { year: Math.floor((t.day - 1) / 12) + 1, season: SEASONS[m], phase: t.phase }; }
function menuNames(S) { return ["状态", "装备", "功法", "任务", "行囊", "人物", ...((S.pets || []).length ? ["灵兽"] : []), ...(S.sect && S.sect.joined ? ["宗门"] : []), ...(S.flags.fly ? ["远行"] : []), "成就", "设置"]; }
export function showMenu(G, tab = 0, movement = false) {
  const { S, P, ui, sfx, ACH, EQ, PETS, COMP, openMenu, save, toTitle } = G;
  sfx.open();
  const r = REALMS[S.realm], au = audioState(), dt = dateText(S), acts = [];
  const ach = ACH.pending(), names = menuNames(S); names.splice(names.length-2,0,...G.ext.tabs());
  if (typeof tab === "string") tab = Math.max(0, names.indexOf(tab));
  const tabs = names.map((n, i) => [n === "成就" && ach ? `成就·${ach}` : n, () => openMenu(i), tab === i]), name = names[tab];
  const reopen = () => openMenu(tab);
  const row = (a, b) => `<div class="row"><span>${a}</span><span>${b}</span></div>`;
  let body = "";
  if (name === "状态") {
    ensureEquip(S); const st = curStyle(S), eq = calcEquipStats(S);
    const lockedQE = spiritSlots(S);
    const gfCnt = S.gf ? Object.keys(S.gf).length : 1;
    const gearLine = [EQUIP[S.eq.w]?.n, EQUIP[S.eq.head]?.n, EQUIP[S.eq.a]?.n, EQUIP[S.eq.legs]?.n, EQUIP[S.eq.feet]?.n, S.eq.b ? EQUIP[S.eq.b]?.n : "无法器"].filter(Boolean).join(" · ");
    body = row("道号 / 路线", `${S.name} · ${st.n}`) + row("境界", r.n) + row("修为", r.need ? `${S.xp} / ${r.need}${r.gate && S.xp >= r.need ? "（瓶颈）" : ""}` : "已至上限")
      + row("气血 / 灵力", `${Math.ceil(P.hp)}/${P.maxHp} · ${Math.ceil(P.mp)}/${P.maxMp}`) + row("攻击 / 减伤", `${P.atk} · ${Math.round(eq.def * 100)}%`)
      + row("披挂", gearLine) + row("已修功法", `${gfCnt} 门（见「功法」页自由配招）` + (lockedQE ? ` · 奇兵技:${st.q.n}` + (spiritLocked(S, "e") ? `/${st.e.n}` : "（E 槽待齐套解放）") : "")) + row("宗门", S.sect && S.sect.joined ? `青云宗 · ${rankOf(S).n}` : "散修")
      + (S.flags.master ? row("师承", `清虚真人 · 师父好感 ${S.af || 0}`) : "") + row("丹术 / 锻造", `${alcLevel(S)} 级 / ${S.frg || 0} 件`)
      + row("斩敌", S.kills) + row("时日", `第 ${dt.year} 年 · ${dt.season} · ${dt.phase}`);
  }
  if (name === "装备") { const pg = EQ.menuPage(reopen); body = pg.body; acts.push(...pg.acts); }
  if (name === "功法") { const pg = artsPage(G,movement,m => showMenu(G,tab,m)); body = pg.body; acts.push(...pg.acts); }
  if (name === "任务") { body = missionLog(G).replace(/<small>/g, '<small style="color:#5a4f3e">') || "<p>眼下没有要紧的事。</p>"; const done = Object.keys(QUESTS).filter((k) => S.q[k] === "done").map((k) => QUESTS[k].n); if (done.length) body += `<p style="margin-top:1em"><small>已完成：${done.join("、")}</small></p>`; }
  if (name === "行囊") {
    body = row(`${coinIcon()} 灵石`, S.coin);
    const bag = bagList(S);
    bag.forEach(([id, c]) => {
      const it = ITEMS[id], k = acts.length;
      if (it.use) acts.push(() => useItem(G, id));
      body += `<div class="li">${itemIcon(id)}<div><b>${it.n}</b> ×${c}<br><small>${it.d}</small></div>${it.use ? `<button class="op" data-i="${k}">服用</button>` : ""}</div>`;
    });
    if (!bag.length) body += "<p>行囊空空。</p>";
  }
  if (name === "人物") {
    if (S.fav.sxc_s) S.fav.sxc = Math.max(S.fav.sxc || 0, S.fav.sxc_s);
    const ids = Object.keys(S.fav).filter((id) => NPCS[id] && id !== "sxc_s");
    body = (COMP.active() ? `<div class="row"><span>同游</span><span>${COMP.statusLine()}</span></div>` : `<p><small>好感够了的人可以邀来同游（顾青禾：成为知己；云裳：第二章后；阿萤：灵芝治眼后）。</small></p>`) + (ids.length ? "" : "<p>还没结识什么人。</p>");
    if (S.comp && !G.C3.defending() && !G.C4.defending()) {
      const k = acts.push(() => {
        S.comp = null; COMP.despawn(); G.refreshNpcs(); G.save(); reopen();
      })-1;
      body += `<p><button class="op" data-i="${k}">请她先回去</button></p>`;
    }
    for (const id of ids) { const d = NPCS[id], f = S.fav[d.relId || id] || 0, rel = S.rel && S.rel[d.relId || id], pu = portraitUrl(d.look); body += `<div class="li">${pu ? `<span class="npc-slot"><img src="${pu}" alt="" onerror="this.parentElement.style.display='none'"></span>` : ""}<div><b>${d.n}</b> <small>${d.tt}</small><br><small>好感 ${f} · ${tierOf(f)}${d.romance && rel ? ` · <span class="heart">情缘 ${STAGES[rel.stage]}</span>` : ""}${d.like ? " · 喜好 " + d.like.split("").map((c) => ({ h: "灵草", o: "矿料", c: "妖丹", d: "丹药", g: "雅物", w: "酒食" }[c])).join("/") : ""}</small></div></div>`; }
  }
  if (name === "宗门") {
    const sc = S.sect, nx = RANKS[sc.rank + 1], p = taskProgress(S);
    body = row("职位", rankOf(S).n) + row("累计 / 可用贡献", `${sc.st} / ${sc.sc}`) + row("宗内修炼加成", `+${Math.round(rankOf(S).bonus * 100)}%`) + row("坊市折扣", `${Math.round(rankOf(S).disc * 100)} 折`) + row("年俸", `${rankOf(S).pay} 灵石（大殿严长老处领取）`)
      + (nx ? row("下一职位", `${nx.n}：贡献 ${nx.st} · ${REALMS[nx.realm] ? REALMS[nx.realm].n : "更高境界"}${nx.exam ? " · " + nx.exam : ""}`) : "") + (p ? row("当前宗门任务", `${p.T.n} ${p.have}/${p.need}`) : "");
  }
  if (name === "远行") {
    body = "<p>御剑凌空，往返各地。须脱战。</p>";
    DEST.filter(d => d.map==="abode" ? homeAccess(S) : routeOpen(S,d.need)).forEach((d) => { const k = acts.length; acts.push(() => flyTo(G,d)); body += `<div class="li"><div><b>${d.n}</b></div><button class="op" data-i="${k}">启程</button></div>`; });
  }
  if (name === "灵兽") { const pg = PETS.menuPage(reopen); body = pg.body; acts.push(...pg.acts); }
  if (name === "成就") { const pg = ACH.menuPage(reopen); body = pg.body; acts.push(...pg.acts); }
  if (name === "设置") body = `<p>进度会自动保存在本机。在菜单「装备」页切换不同兵器可体验<b>剑修(4段)、刀修(4段破军)、棍修(如意棒随阶位从2段进化至4段、5段)、养剑葫芦(4段剑指)、纯法修(灵杖2段、拂尘4段)、体修(5段武道)</b>六种截然不同的普攻路线；在菜单<b>「功法」</b>页可装配已学功法并修炼升重。如意棒与传世神兵由器灵接管 Q / E，仍可给 U 装配通用功法。</p><p><b>手机横屏</b>：安卓端默认双向横屏沉浸全屏；网页端可点下方「全屏横屏」一键锁定横屏视野。左半屏摇杆移动，右下弧形键位施展普攻、身法与功法神通。</p><p><b>键盘</b>：WASD 移动 · J 普攻 · 空格/K 闪身 · Q / E / U 三槽功法神通 · V 御剑飞行 · R 服丹 · F 交互 · Esc 菜单。</p>`;
  const dismiss = () => ui.closePanel();
  const btn = [["继续", dismiss]];
  if (name === "设置") {
    const fsOn = !!(document.fullscreenElement || document.webkitFullscreenElement);
    btn.unshift(
      [`音效：${au.sfx ? "开" : "关"}`, () => { setAudio({ sfx: !au.sfx }); saveOpt(); openMenu(tab); }],
      [`配乐：${au.bgm ? "开" : "关"}`, () => { setAudio({ bgm: !au.bgm }); saveOpt(); openMenu(tab); }],
      ...(window.JTNative ? [] : [[fsOn ? "退出全屏" : "全屏横屏", async () => { await ui.requestLandscape(true); openMenu(tab); }]])
    );
    btn.push(["回标题", async () => { save(); ui.closePanel(); await ui.fade(true); toTitle(); ui.fade(false); }]);
  }
  body = G.ext.menu(name,acts,reopen) + body;
  ui.openPanel("九天仙途 · 青云篇", body, btn, tabs, acts, { dismiss });
}
function useItem(G, id) {
  const { S, P, ui, sfx, gainXp, applyRealm, refreshHud, save, openMenu } = G;
  const it = ITEMS[id]; if (!bagCount(S, id)) return;
  if (it.use === "mp") { P.mp = P.maxMp; sfx.heal(); ui.toast("灵力回满"); }
  else if (it.use === "xp") { const n = Math.round((REALMS[S.realm].need || 600) * 0.15); gainXp(n); ui.toast(`服下${it.n} · 修为 +${n}`); }
  else if (it.use === "hpmax") {
    if ((S.cuiti || 0) >= 5) return ui.toast("体魄药力已达五枚上限");
    S.cuiti = (S.cuiti || 0) + 1; applyRealm(false); P.hp = Math.min(P.maxHp, P.hp + 12); sfx.level(); ui.toast("服下淬体丹 · 气血上限永久 +12");
  }
  bagAdd(S, id, -1); refreshHud(); save(); openMenu("行囊");
}
function saveOpt() { try { const a = audioState(); localStorage.setItem("jt3d.opt", JSON.stringify({ sfx: a.sfx, bgm: a.bgm })); } catch (_) {} }
