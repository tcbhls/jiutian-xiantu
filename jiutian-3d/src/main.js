// 入口：主循环、玩家操控、战斗结算、任务推进、存档、地图切换，以及昼夜、宗门、情缘、三槽装备与五流派、开放剧情网装配。
import { Gfx, THREE, CAM_YAW, glowMat, LAYER_FX } from "./gfx.js";
import { enterMap, curMap, MAPS, groundH, resolveMove, zoneOf, isBlocked, ALTAR } from "./world.js";
import { SECT } from "./map-sect.js";
import { makeHumanoid, animateHumanoid, makeWolf, animateWolf, makeHerb, makeChest, addSilhouette, makeFlyingSword } from "./actors.js";
import { portrait, portraitUrl } from "./portrait.js";
import { Fx } from "./fx.js";
import { initAudio, sfx, setMood, setAudio, audioState } from "./audio.js";
import { Input } from "./input.js";
import { UI } from "./ui.js";
import { REALMS, SKILLS, FOES, SPAWNS, NPCS, QUESTS, TALK, CHESTS, GATES } from "./data.js";
import { DAY_LEN, timeOf, applySky, advanceTo } from "./daytime.js";
import { createFoeAI } from "./foe-ai.js";
import { ITEMS, bagAdd, bagCount, bagList, alcLevel, itemIcon, coinIcon } from "./items.js";
import { RANKS, majorOf, rankOf, sectInit, taskProgress, salaryDue } from "./sect.js";
import { tierOf, relOf, chat, gift, addQy, stageCheck, STAGES } from "./relation.js";
import { createPets } from "./pets.js";
import { createCompanion } from "./companion.js";
import { createAchieve } from "./achieve.js";
import { createDungeon } from "./dungeon.js";
import { EQUIP, STYLES, ensureEquip, curStyle, curStyleId, grantGear, heroLookOver, calcEquipStats, createEquipRuntime } from "./equip.js";
import { buildOpenTalk, injectNpcOps, openWorldSpots } from "./open-world.js";
import { createPanels } from "./panels.js";
import { createDevTools } from "./dev-panel.js";

const SAVE_KEY = "jt3d.save.v1";
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const SEASONS = ["初春", "仲春", "暮春", "初夏", "仲夏", "季夏", "初秋", "仲秋", "暮秋", "初冬", "仲冬", "残冬"];

const gfx = new Gfx(document.getElementById("gl"));
gfx.scene.background = new THREE.Color(0xbfd3e6);
let mapId = "town", W = enterMap("town", gfx.scene);
const fx = new Fx(gfx.scene, groundH);
const ui = new UI(gfx);
const input = new Input();
document.getElementById("load").remove();
// 对话头像：按说话人名字找到人物外观（主角同步当前服装外观），优先高清透明立绘，其余用 3D 模型渲染
const LOOK_BY_NAME = { "沈墨": "sm", "黑鳞附体·沈墨": "sm", "厉坤": "boss", "劫修首领·厉坤": "boss" }; for (const id in NPCS) LOOK_BY_NAME[NPCS[id].n] = NPCS[id].look;
ui.portraitFor = (who) => { const k = LOOK_BY_NAME[who] || (who === P.name ? heroKind : null); return k ? portrait(gfx.renderer, k) : null; };

/* ---------- 存档 ---------- */
function newSave() { return { v: 1, name: "无名子", realm: 0, xp: 0, hp: 100, mp: 40, coin: 30, pot: 2, herb: 0, map: "town", x: 0, z: 2.5, q: { m1: 0 }, flags: {}, fav: {}, count: {}, herbs: {}, chest: {}, time: 0, kills: 0, clock: DAY_LEN * 0.15, bag: {}, rel: {}, af: 0, alc: 0, frg: 0, sect: null, eq: { w: "w_old_sword", a: "a_cloth", b: null }, gear: ["w_old_sword", "a_cloth"] }; }
let S = null;
function load() { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.v === 1) { const out = Object.assign(newSave(), s); ensureEquip(out); return out; } } catch (_) {} return null; }
let saveT = 0;
function save() {
  if (!S || P.dead || traveling) return;
  const ret = mapId === "abyss" ? DG.ret() : null;               // 秘境里存档：记成入口处
  if (ret) { S.map = ret.map; S.x = +ret.x.toFixed(2); S.z = +ret.z.toFixed(2); } else { S.map = mapId; S.x = +P.x.toFixed(2); S.z = +P.z.toFixed(2); } S.hp = Math.round(P.hp); S.mp = Math.round(P.mp); try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (_) {} }
const today = () => timeOf(S ? S.clock : DAY_LEN * 0.3).day;

/* ---------- 玩家 ---------- */
const P = { x: 0, z: 2.5, y: 0, face: Math.PI, vx: 0, vz: 0, hp: 100, mp: 40, maxHp: 100, maxMp: 40, atk: 10, xp: 0, name: "无名子",
  atkI: -1, atkT: 0, atkHit: false, atkQueued: false, comboT: 0, dashT: 0, dashCd: 0, inv: 0, hurtT: 0, castT: 0, cd1: 0, cd2: 0, cd3: 0, potCd: 0, dead: false, deadT: 0, stepT: 0, medT: 0, medXp: 0, regenT: 0, combat: 0, fly: false };
let hero = null, heroKind = "", heroSig = "", heroTrail = null;
const flySword = makeFlyingSword();
const flyRibbon = fx.createRibbonTrail({ palette: "sword", width: 0.78, len: 18 });
/** 换主角外观与三槽装备：重建 3D 模型，同步武器/护具/悬浮法器建模，刀光与飞剑挂到新模型上 */
function setHeroLook(kind, force) {
  const k = kind || heroKind || "hero";
  const over = S ? heroLookOver(S) : null;
  const sig = k + "|" + JSON.stringify(over);
  if (!force && hero && heroSig === sig) return;
  const faceChanged = heroKind !== k;
  const old = hero; hero = makeHumanoid(k, over); heroKind = k; heroSig = sig;
  addSilhouette(hero, 0x9fd8ff); gfx.scene.add(hero.root);
  if (old) { hero.root.position.copy(old.root.position); hero.root.rotation.y = old.root.rotation.y; hero.root.visible = old.root.visible; hero.drawn = hero.sheathable ? old.drawn : 1; gfx.scene.remove(old.root); }
  const sid = S ? curStyleId(S) : "sword";
  const tCol = sid === "rod" ? ((S && S.ruyi >= 3) ? 0xffe066 : 0xffaa4c) : sid === "saber" ? 0xff9a4a : sid === "body" ? 0xffe27a : sid === "gourd" ? 0x9ff2ff : 0xdff3ff;
  if (heroTrail) { heroTrail.tipObj = hero.blade; heroTrail.rootObj = hero.weapon; heroTrail.color.set(tCol); }
  else heroTrail = fx.trail(hero.blade, hero.weapon, tCol, 10);
  hero.root.add(flySword); flySword.position.y = -0.02; flySword.visible = P.fly;
  if (faceChanged) ui.setHeroFace(portrait(gfx.renderer, k));
}
setHeroLook("hero");
function applyRealm(full) {
  const r = REALMS[S.realm], eq = calcEquipStats(S);
  P.maxHp = r.hp + eq.hp; P.maxMp = r.mp + eq.mp;
  P.atk = Math.round((r.atk + eq.atk) * (typeof PETS !== "undefined" && PETS.active() ? 1.08 : 1));
  if (full) { P.hp = P.maxHp; P.mp = P.maxMp; }
  P.hp = Math.min(P.hp, P.maxHp); P.mp = Math.min(P.mp, P.maxMp);
}
function onEquipChange() { setHeroLook(heroKind, true); applyRealm(false); refreshHud(); save(); }

/* ---------- 地图上的东西：人物、采集物、宝箱、路牌。每张图首次进入时创建并挂进该图的组，之后随组显隐 ---------- */
const npcs = [], herbs = [], chests = [];
const perMap = {};
function populate(id) {
  if (perMap[id]) return perMap[id];
  const G = MAPS[id].W.group, M = { npcs: [], herbs: [], chests: [], signs: [] };
  for (const nid in NPCS) {
    const d = NPCS[nid]; if ((d.map || "town") !== id) continue;
    const a = makeHumanoid(d.look);
    a.root.position.set(d.x, groundH(d.x, d.z), d.z); a.root.rotation.y = d.face || 0; G.add(a.root);
    const n = { id: nid, d, a, x: d.x, z: d.z, baseFace: d.face || 0, face: d.face || 0, label: null };
    n.label = ui.label("npc", `<i></i>${d.n}`, { x: d.x, y: groundH(d.x, d.z), z: d.z }, 1.75 * a.scale);
    M.npcs.push(n);
  }
  MAPS[id].W.herbs.forEach((h, i) => { const g = makeHerb(h.kind); g.position.set(h.x, groundH(h.x, h.z), h.z); G.add(g); M.herbs.push({ i, x: h.x, z: h.z, g, respawn: 0, kind: h.kind }); });
  for (const c of CHESTS) { if (c.map !== id) continue; const g = makeChest(); g.position.set(c.x, groundH(c.x, c.z), c.z); g.rotation.y = c.ry || 0; G.add(g); M.chests.push({ id: c.id, x: c.x, z: c.z, g, loot: c.loot, open: false }); }
  for (const l of MAPS[id].W.labels) M.signs.push(ui.label("sign", l.text, { x: l.x, y: l.y, z: l.z }));
  return (perMap[id] = M);
}
function switchMap(id) {
  if (perMap[mapId]) { for (const n of perMap[mapId].npcs) n.label.on = false; for (const l of perMap[mapId].signs) l.on = false; }
  if (duel) endDuel(false, "away");
  mapId = MAPS[id] ? id : "town"; W = enterMap(mapId, gfx.scene);
  const M = populate(mapId);
  npcs.length = 0; npcs.push(...M.npcs); herbs.length = 0; herbs.push(...M.herbs); chests.length = 0; chests.push(...M.chests);
  for (const l of M.signs) l.on = true;
  gfx.scene.background.set(curMap().sky);
  if (S) { if (mapId === "sea") S.flags.seaArrived = 1; for (const c of chests) { c.open = !!S.chest[c.id]; c.g.userData.lid.rotation.x = c.open ? -1.9 : 0; } resetFoes(); checkQuests(); }
  fx.clearProjectiles(); AI.hazards.length = 0;
}
let traveling = false;
async function travel(id, at) {
  if (traveling) return; traveling = true; P.medT = 0; P.vx = P.vz = 0; P.atkI = -1; heroTrail.on = false;
  await ui.fade(true);
  switchMap(id); setFly(false, true);
  const a = at || curMap().arrive; P.x = a.x; P.z = a.z; P.face = a.face ?? Math.PI; P.y = groundH(P.x, P.z);
  gfx.target.set(P.x, P.y + 0.9, P.z); zoneName = ""; traveling = false; PETS.place(); COMP.place(); save();
  await ui.fade(false);
  if (mapId !== "abyss") ui.zone(curMap().name);
}
const nearAltar = (m) => !!W.altar && Math.hypot(P.x - W.altar.x, P.z - W.altar.z) < W.altar.r + m;

/* ---------- 敌人 ---------- */
const foes = [], respawns = [];
const spawnList = () => SPAWNS[mapId] || [];
const spawnEnv = () => ({ night: S ? timeOf(S.clock).night : 0 });
function spawnFoe(i, at) {
  const [kind, x, z] = at || spawnList()[i], d = FOES[kind];
  const a = d.quad ? makeWolf(d.quad) : makeHumanoid(d.model);
  addSilhouette(a, 0xd0553a); a.root.position.set(x, groundH(x, z), z); gfx.scene.add(a.root);
  const f = { i, kind, d, a, x, z, hx: x, hz: z, face: Math.random() * 6.28, hp: d.hp, mhp: d.hp, state: "idle", t: rnd(0, 2), cd: rnd(0.3, 1.2), hurtT: 0, dead: false, deadT: 0, wanderT: rnd(1, 4), tx: x, tz: z, kb: 0, kbx: 0, kbz: 0, label: null, phase: 1, trail: null, stun: 0 };
  f.label = ui.label("foe" + (d.boss ? " boss" : ""), `${d.elite ? `<span>${d.n}</span>` : ""}<div class="eb"><i style="width:100%"></i></div>`, f, d.quad ? (d.lh || 1.1) : 1.75 * a.scale); f.label.on = false;
  if (a.blade) f.trail = fx.trail(a.blade, a.weapon, d.boss ? 0xff8a5a : 0xffd0b0, 8);
  foes.push(f); return f;
}
function removeFoe(f) {
  gfx.scene.remove(f.a.root); ui.removeLabel(f.label);
  if (f.trail) { gfx.scene.remove(f.trail.m); const k = fx.trails.indexOf(f.trail); if (k >= 0) fx.trails.splice(k, 1); }
  const k = foes.indexOf(f); if (k >= 0) foes.splice(k, 1);
}
const killedCond = new Set();          // 带条件的刷怪点被打掉后，本次进图内不再刷
function resetFoes() {
  for (const f of [...foes]) removeFoe(f);
  respawns.length = 0; killedCond.clear();
  const E = spawnEnv();
  spawnList().forEach((s, i) => { const d = FOES[s[0]]; if (d.once && S.flags[d.once]) return; if (s[3] && !s[3](S, E)) return; spawnFoe(i); });
}
/** 带条件的刷怪点随剧情 / 昼夜实时出现、消失（没在打的才会被收回） */
function syncSpawns() {
  const E = spawnEnv();
  spawnList().forEach((s, i) => {
    if (!s[3]) return;
    const d = FOES[s[0]], cur = foes.find((f) => f.i === i);
    const want = s[3](S, E) && !(d.once && S.flags[d.once]) && !respawns.some((r) => r.i === i) && !killedCond.has(i);
    if (want && !cur) spawnFoe(i);
    else if (!want && cur && !cur.dead && cur.state === "idle") removeFoe(cur);
  });
}

/* ---------- 任务 ---------- */
function questHtml() {
  let out = "";
  for (const id in QUESTS) { const st = S.q[id]; if (st == null || st === "done") continue; const q = QUESTS[id], s = q.steps[st]; const d = typeof s.d === "function" ? s.d(S) : s.d; out += `<div><b>${q.side ? "支线" : "主线"} · ${q.n}</b><br><small>${d}</small></div>`; }
  const dgs = DG.status(); if (dgs) return dgs;
  const p = S.sect && taskProgress(S); if (p) out += `<div><b>宗门 · ${p.T.n}</b><br><small>${p.T.d}（${p.have}/${p.need}）${p.ok ? " · 可交付" : ""}</small></div>`;
  if (!out && S.flags.chapter2) out = `<b>第三章 · 东海蓬莱</b><br><small>后续剧情筹备中 · 自由游历</small>`;
  else if (!out && S.flags.chapter1) out = `<b>第一章 完</b><br><small>自由游历中</small>`;
  return out;
}
function checkQuests() {
  for (const id in QUESTS) { const st = S.q[id]; if (st == null || st === "done") continue; const s = QUESTS[id].steps[st]; if (s.done && s.done(S) && st < QUESTS[id].steps.length - 1) { S.q[id] = st + 1; sfx.quest(); ui.toast("任务更新 · " + QUESTS[id].n); } }
  ui.setQuest(questHtml()); markNpcs();
}
function markNpcs() {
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
  for (const n of npcs) { const hid = (n.d.hidden && n.d.hidden(S)) || S.comp === n.id; n.a.root.visible = !hid; n.label.on = !hid; n.label.e.querySelector("i").textContent = want[n.id] || ""; }
}

/* 主线指引：脚下一枚金色箭头指向当前主线目标（同一张图、距离较远时显示） */
const guide = new THREE.Group(), guideCone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.46, 3), glowMat(0xffe08a, 0.85));
guideCone.rotation.x = Math.PI / 2; guideCone.layers.set(LAYER_FX); guide.add(guideCone); guide.visible = false; gfx.scene.add(guide);
function mainTarget() {
  for (const id in QUESTS) { const q = QUESTS[id], st = S.q[id]; if (q.side || st == null || st === "done") continue; const s = q.steps[st]; if (!s.at) continue; return { at: s.at(), map: s.map || "town" }; }
  return null;
}
function updateGuide(T) {
  const t = mode === "play" && !ui.dlgOpen && !P.dead ? mainTarget() : null;
  if (t && t.map !== mapId) { const p = (W.portals || []).find((o) => o.to === t.map); if (p) { t.at = [p.x, p.z]; t.map = mapId; } }      // 目标在别的图：先指向通往那张图的路口
  const ok = t && t.map === mapId && Math.hypot(t.at[0] - P.x, t.at[1] - P.z) > 4.5;
  guide.visible = !!ok; if (!ok) return;
  const a = Math.atan2(t.at[0] - P.x, t.at[1] - P.z), r = 1.15 + Math.sin(T * 4) * 0.08;
  guide.position.set(P.x + Math.sin(a) * r, P.y + 0.12, P.z + Math.cos(a) * r); guide.rotation.y = a;
  guideCone.material.opacity = 0.55 + Math.sin(T * 4) * 0.25;
}

/* ---------- 剧情接口（对话脚本里的 A.xxx） ---------- */
const API = {
  start(id) { S.q[id] = 0; if (QUESTS[id].onStart) QUESTS[id].onStart(S); sfx.quest(); ui.toast("接取任务 · " + QUESTS[id].n); checkQuests(); },
  next(id) { S.q[id] = (S.q[id] || 0) + 1; checkQuests(); },
  done(id) { S.q[id] = "done"; sfx.quest(); ui.toast("任务完成 · " + QUESTS[id].n); checkQuests(); },
  give(o) {
    if (o.coin) { S.coin = Math.max(0, S.coin + o.coin); if (o.coin > 0) { ui.toast("灵石 +" + o.coin); sfx.coin(); } }
    if (o.pot) { S.pot += o.pot; ui.toast("回春丹 +" + o.pot); }
    if (o.bag) for (const k in o.bag) { bagAdd(S, k, o.bag[k]); ui.toast(`${ITEMS[k].n} +${o.bag[k]}`); }
    if (o.xp) gainXp(o.xp); refreshHud();
  },
  flag(k) { S.flags[k] = 1; if (k === "gotS2") EQ.learnGongfa("gf_sword_rain"); checkQuests(); },
  fav(id, n) { S.fav[id] = clamp((S.fav[id] || 0) + n, -20, 200); },
  heal(k = 1) { P.hp = Math.min(P.maxHp, P.hp + P.maxHp * k); P.mp = Math.min(P.maxMp, P.mp + P.maxMp * k); sfx.heal(); fx.sparkle(P.x, P.y + 0.9, P.z, 0x8be0a8, 10); refreshHud(); },
  say(who, lines, ops) { setTimeout(() => ui.talk(who, lines, ops, endTalk), 0); },
  // —— 第二章 ——
  bag(id, n) { bagAdd(S, id, n); if (n > 0) ui.toast(`${ITEMS[id].n} +${n}`); checkQuests(); },
  contrib(n) { const sc = sectInit(S); sc.st += n; sc.sc += n; ui.toast("宗门贡献 +" + n); checkQuests(); },
  joinSect() { const sc = sectInit(S); sc.joined = 1; sc.rank = Math.max(sc.rank, 1); sc.st += 30; sc.sc += 30; sc.payDay = today(); ui.zone("拜入青云", "外门弟子 · 宗门贡献 +30"); checkQuests(); },
  rank(r) { const sc = sectInit(S); sc.rank = Math.max(sc.rank, r); ui.zone("晋升 · " + RANKS[sc.rank].n, `坊市 ${Math.round(RANKS[sc.rank].disc * 100)} 折 · 宗内修炼 +${Math.round(RANKS[sc.rank].bonus * 100)}%`); },
  rankName() { return rankOf(S).n; },
  openPets() { setTimeout(() => PETS.buyPanel(), 0); },
  rel(id) { return relOf(S, id); },
  setStage(id, k) { relOf(S, id).stage = k; ui.zone(`情缘 · ${STAGES[k]}`, NPCS[id].n); sfx.quest(); },
  daolv(id) { S.flags.daolv = id; ui.toast("结为道侣 · 修炼 +10% · 同游时可施展合修技"); },
  setLook(k) { if (k === "hero_sect") grantGear(S, "a_sect_robe", true); setHeroLook(k, true); applyRealm(false); refreshHud(); ui.toast("换上了青云道袍"); },
  duel(re) { startDuel(re); },
  openBoard() { setTimeout(() => PANELS.openBoard(), 0); }, openTreasury() { setTimeout(() => PANELS.openTreasury(), 0); }, openAlchemy() { setTimeout(() => PANELS.openAlchemy(), 0); },
  salaryDue() { return salaryDue(S, today()); },
  salary() { const pay = salaryDue(S, today()); if (!pay) return; S.sect.payDay = today(); API.give({ coin: pay }); },
  af(n) { S.af = (S.af || 0) + n; masterTeach(); },
  learn(k) { if (k === "s3") { S.flags.gotS3 = 1; EQ.learnGongfa("gf_mage_thunder"); } refreshHud(); },
  lunDao() { lunDao(); },
  qy(id, n) { addQy(S, id, n); },
  stageName(id) { return STAGES[relOf(S, id).stage]; }
};
let talkNpc = null;
function endTalk() { talkNpc = null; save(); }
/** 交谈：人物自己的对话之外，统一在最前面加「叙话闲聊」（每天一次涨好感）、有可送之物时加「赠礼」 */
function openTalk(n) {
  if (P.fly) setFly(false);
  const fn = OPEN_TALK[n.id] || TALK[n.id];
  const r = fn(S, API); talkNpc = n; sfx.open();
  n.face = Math.atan2(P.x - n.x, P.z - n.z); P.face = Math.atan2(n.x - P.x, n.z - P.z);
  let ops = r.ops;
  if (!r.end && !OPEN_TALK[n.id]) ops = injectNpcOps(n.id, S, API, G, ops);
  if (ops && ops.length) {
    const own = ops.find((o) => o[0] === "闲聊两句" || o[0] === "叙旧");
    const rest = ops.filter((o) => o !== own);
    const extra = [["叙话闲聊", () => doChat(n, own && own[1])]];
    if (giftables().length) extra.push(["赠礼", () => setTimeout(() => openGift(n), 0)]);
    ops = [...extra, ...COMP.talkOps(n), ...rest];
  }
  ui.talk(r.who, r.lines, ops, () => { if (r.end) r.end(); endTalk(); });
}
const CHAT_LINES = { 敌视: "（对方冷着脸，根本不想搭理你）", 陌生: "（对方客气地点点头，寒暄了两句天气）", 相识: "（你们聊起近来山上山下的闲事，倒也投机）", 友善: "（说起最近的见闻，对方的话明显多了起来）", 信任: "（对方把压在心底的事说给你听，末了还叮嘱你保重）", 莫逆: "（无需多言，相视一笑，便知彼此心意）" };
function doChat(n, own) {
  const d = n.d, g = chat(S, n.id, today(), d.romance);
  if (!g) { API.say(d.n, ["（今天已经聊过了。明日再来吧）"]); return; }
  const tier = tierOf(S.fav[n.id] || 0), up = d.romance ? stageCheck(S, n.id) : null;
  if (own) own(); else API.say(d.n, [CHAT_LINES[tier]]);
  ui.toast(`${d.n} 好感 +${g} · ${tier}`);
  if (up) setTimeout(() => { ui.zone(`情缘 · ${up}`, d.n); sfx.quest(); }, 600);
}
const giftables = () => bagList(S).filter(([id]) => ["h", "o", "c", "d", "g"].includes(ITEMS[id].cat));
function openGift(n) {
  const d = n.d, list = giftables(), acts = [];
  let body = `<p>赠予 <b>${d.n}</b>（好感 ${S.fav[n.id] || 0} · ${tierOf(S.fav[n.id] || 0)}）。投其所好，事半功倍；同一件东西连着送，心意就淡了。</p>`;
  list.forEach(([id, c], k) => { const it = ITEMS[id]; acts.push(() => giveGift(n, id)); body += `<div class="li">${itemIcon(id)}<div><b>${it.n}</b> ×${c}<br><small>${it.d}</small></div><button class="op" data-i="${k}">送出</button></div>`; });
  ui.openPanel("赠礼", body || "<p>行囊里没有能送的东西。</p>", [["作罢", () => ui.closePanel()]], null, acts);
}
function giveGift(n, id) {
  const d = n.d, r = gift(S, n.id, id, today(), d.like, d.romance);
  ui.closePanel();
  if (r.err) { API.say(d.n, [r.err]); return; }
  bagAdd(S, id, -1);
  if (n.id === "qx" && S.flags.master) API.af(Math.ceil(r.gain / 2));
  const up = d.romance ? stageCheck(S, n.id) : null;
  API.say(d.n, [r.liked ? "（眼睛一亮，小心收好）……你怎么知道我正缺这个？" : "（收下了，客气地道了声谢）"]);
  ui.toast(`${d.n} 好感 +${r.gain} · ${tierOf(S.fav[n.id] || 0)}`); if (up) setTimeout(() => ui.zone(`情缘 · ${up}`, d.n), 600);
  refreshHud(); save();
}
/* —— 拜师论道（清虚真人）：每天一次，师父好感 +4、修为 +8%；师父好感到 12 传《五雷咒》 —— */
function lunDao() {
  if (S.lunDay === today()) return API.say("清虚真人", ["（他摆摆手）一日一问足矣。贪多嚼不烂，回去好好想想。"]);
  S.lunDay = today(); const need = REALMS[S.realm].need || 600;
  const talks = [["你问剑为何物？剑是手的延伸，也是心的延伸。心不定，剑先乱。", "（你若有所悟，周身灵力运转顺畅了几分）"], ["雷法与剑法本是一路：都要快，都要准，都不能犹豫。", "（他抬手虚引，天边隐隐响了一声闷雷）"], ["修行如攀山，境界只是落脚处。走得太快的人，最容易摔下去。"], ["东海的黑潮三百年一涨。下一次，大约就在这几年了。"]];
  API.say("清虚真人", talks[(S.af || 0) % talks.length]); API.af(4); gainXp(Math.round(need * 0.08));
}
function masterTeach() { if (S.flags.master && (S.af || 0) >= 12 && !S.flags.gotS3) API.learn("s3"); }

/* ---------- 成长 ---------- */
function refreshHud() {
  if (!S) return;
  ui.setBars(P, REALMS[S.realm].n, REALMS[S.realm].need); ui.setCoin(S.coin); ui.setPot(S.pot);
  if (typeof EQ !== "undefined") EQ.syncSkillBar();
  const bf = document.getElementById("b-fly"); bf.classList.toggle("hide", !S.flags.fly); bf.classList.toggle("on", P.fly);
}
function gainXp(n, quiet) {
  if (S.realm === 0) { P.xp = S.xp = Math.min(REALMS[0].need, S.xp + n); refreshHud(); return; }    // 凡人须到灵台引气
  S.xp += n; if (!quiet) ui.float("+" + n + " 修为", { x: P.x, y: P.y + 2.2, z: P.z }, "info");
  while (REALMS[S.realm].need && S.xp >= REALMS[S.realm].need) {
    const R = REALMS[S.realm];
    if (S.realm >= REALMS.length - 1 || (R.gate && !S.flags["gate_" + R.gate])) { S.xp = R.need; if (!S.flags.capToast) { S.flags.capToast = 1; ui.toast(R.gate && GATES[R.gate] && GATES[R.gate](S) ? `修为已至${R.n} · 去打坐处冲击${R.gate}` : `修为已至${R.n}瓶颈 · 机缘未到`); } break; }
    S.xp -= R.need; S.realm++; breakthrough();
  }
  P.xp = S.xp; refreshHud();
}
function breakthrough() {
  applyRealm(true); sfx.level(); fx.levelUp(P.x, P.y, P.z); gfx.shake = 0.35; hitStop = 0.12;
  ui.zone("突破 · " + REALMS[S.realm].n, "气血灵力尽复");
  if (S.realm === SKILLS.s2.unlock && S.flags.gotS2) ui.toast("《万剑归宗》已可催动");
  checkQuests();
}

/* ---------- 战斗结算 ---------- */
let hitStop = 0;
function damageFoe(f, dmg, crit, kx, kz, kb = 3) {
  if (f.dead) return;
  const armor = !!(f.d.boss || f.d.elite), heavy = kb >= 4;
  dmg *= (f.brk > 0 ? 1.15 : 1) * DG.dmgMul();
  f.hp -= dmg; f.hurtT = 0.22; f.a.flash = 1; f.kb = kb * (f.d.boss ? 0.25 : f.d.elite ? 0.5 : 1); f.kbx = kx; f.kbz = kz;
  if (!armor) f.stun = Math.max(f.stun, heavy ? 0.32 : 0.07);
  if (f.state === "idle" || (f.state === "return" && Math.hypot(f.x - f.hx, f.z - f.hz) < 10)) f.state = "chase";
  if (!armor && heavy && f.state === "wind") { f.state = "chase"; f.cd = 0.6; ui.float("破招", { x: f.x, y: f.a.root.position.y + 1.9, z: f.z }, "info"); }
  const y = f.a.root.position.y + (f.d.quad ? 0.5 * f.a.scale : 0.95);
  fx.hit(f.x, y, f.z, crit); fx.blood(f.x, y, f.z, f.d.quad ? 0x8a2a22 : f.d.model === "puppet" || f.d.model === "ironpuppet" ? 0x9a6a3e : f.d.model === "shadow" ? 0x6a3a9a : 0xa82a22);
  ui.float(String(Math.round(dmg)), { x: f.x, y: y + 0.7, z: f.z }, crit ? "crit" : "");
  sfx.hit(crit); hitStop = Math.max(hitStop, crit ? 0.085 : 0.045); gfx.shake = Math.max(gfx.shake, crit ? 0.22 : 0.1);
  f.label.e.querySelector(".eb i").style.width = Math.max(0, f.hp / f.mhp * 100) + "%";
  if (f.duel) { if (f.hp <= f.mhp * 0.12) endDuel(true); else if (duel) ui.boss(f.d.n, f.hp / f.mhp); return; }
  if (f.hp <= 0) killFoe(f);
}
function killFoe(f) {
  f.dead = true; f.deadT = 0; f.state = "dead"; f.label.on = false; if (f.trail) f.trail.on = false; sfx.die();
  S.kills++; const key = f.d.countAs || f.kind; S.count[key] = (S.count[key] || 0) + 1;
  const coin = Math.round(rnd(f.d.coin[0], f.d.coin[1])); if (coin) { S.coin += coin; ui.float("+" + coin + " 灵石", { x: f.x, y: f.a.root.position.y + 1.4, z: f.z }, "info"); sfx.coin(); }
  gainXp(f.d.xp);
  if (Math.random() < (f.d.elite || f.d.boss ? 1 : 0.14)) { S.pot++; ui.toast("拾得回春丹"); }
  for (const [id, p] of f.d.drop || []) if (Math.random() < p) { bagAdd(S, id, 1); ui.toast("拾得 " + ITEMS[id].n); }
  if (f.kind === "boss") {
    if (grantGear(S, "w_likun_saber", false)) ui.toast("夺得神兵 · 【厉坤·断岳巨刀】（菜单「装备」可换刀修）");
    EQ.learnGongfa("gf_saber_blood");
    if (!S.flags.gotRuyiMat1 && !bagCount(S, "ruyi_mat1")) { S.flags.gotRuyiMat1 = 1; bagAdd(S, "ruyi_mat1", 1); ui.toast("夺得奇物 · 【赤阳地火精】（可找石小锤升阶如意神棒）"); }
  }
  if (f.kind === "ironpuppet") {
    if (grantGear(S, "w_iron_fist", false)) ui.toast("拾得重兵 · 【玄铁重拳套】（菜单「装备」可换体修）");
    if (!S.flags.gotRuyiMat2 && !bagCount(S, "ruyi_mat2")) { S.flags.gotRuyiMat2 = 1; bagAdd(S, "ruyi_mat2", 1); ui.toast("核心析出 · 【剑冢龙煞金髓】（可找石小锤觉醒三阶如意金箍棒！）"); }
  }
  if (f.kind === "shenmo") {
    bagAdd(S, "iceiron", 2); ui.toast("拾得 寒冰铁 ×2");
    if (!S.flags.gotRuyiMat2 && !bagCount(S, "ruyi_mat2")) { S.flags.gotRuyiMat2 = 1; bagAdd(S, "ruyi_mat2", 1); ui.toast("获奇物 · 【剑冢龙煞金髓】"); }
  }
  if (f.d.once) S.flags[f.d.once] = 1;
  if (f.d.boss) { hitStop = 0.35; gfx.shake = 0.6; fx.levelUp(f.x, f.a.root.position.y, f.z); sfx.boom(); if (f.d.slain) ui.zone(...f.d.slain); ui.boss(null); for (const o of foes) if (o.summoned && !o.dead) killFoe(o); }
  if (f.d.respawn && f.i >= 0) respawns.push({ i: f.i, t: f.d.respawn });
  else if (f.i >= 0 && spawnList()[f.i] && spawnList()[f.i][3]) killedCond.add(f.i);
  checkQuests(); refreshHud(); save();
}
function hurtPlayer(dmg, fromX, fromZ) {
  if (DEV.isGod()) { ui.float("无敌", { x: P.x, y: P.y + 1.8, z: P.z }, "info"); return; }
  if (P.dead || P.inv > 0) { if (P.inv > 0 && P.dashT > 0) ui.float("闪", { x: P.x, y: P.y + 1.8, z: P.z }, "info"); return; }
  if (P.fly) setFly(false);
  dmg *= DG.hurtMul();
  dmg = EQ.modifyHurt(dmg, fromX, fromZ);
  if (dmg <= 0) return;
  if (P.shield > 0) { const a = Math.min(P.shield, dmg); P.shield -= a; dmg -= a; fx.sparkle(P.x, P.y + 1, P.z, 0x9ad8a8, 6); if (dmg <= 0.5) { ui.float("挡", { x: P.x, y: P.y + 1.8, z: P.z }, "info"); P.inv = 0.3; return; } }
  if (duel && P.hp - dmg <= P.maxHp * 0.08) { P.hp = Math.max(1, P.hp - dmg); endDuel(false); return; }
  P.hp -= dmg; P.hurtT = 0.3; P.inv = 0.5; hero.flash = 1; P.medT = 0; P.combat = 4;
  const d = Math.hypot(P.x - fromX, P.z - fromZ) || 1; P.vx = (P.x - fromX) / d * 5; P.vz = (P.z - fromZ) / d * 5;
  ui.float("-" + Math.round(dmg), { x: P.x, y: P.y + 1.9, z: P.z }, "hurt"); fx.blood(P.x, P.y + 0.9, P.z); sfx.hurt(); gfx.shake = Math.max(gfx.shake, 0.28); hitStop = Math.max(hitStop, 0.05);
  if (P.hp <= 0) { P.hp = 0; P.dead = true; P.deadT = 0; heroTrail.on = false; sfx.lose(); ui.boss(null); setTimeout(onDeath, 1700); }
  refreshHud();
}
const DEATH_TALK = {
  town: { who: "柳三娘", lines: (lost) => ["（你在醉仙楼的长凳上醒来，额头上搭着块凉毛巾）", `醒了？赵大川把你背回来的。药钱我从你袋里扣了${lost ? " " + lost + " 灵石" : "……算了，你也没几个钱"}。`, "下回量力而行。命只有一条，酒钱可以慢慢还。"] },
  sea: { who: "守祠人", lines: (lost) => ["（你在海神祠的蒲团上醒来，香炉里的烟还没散）", `海边的东西凶，莫要逞强。${lost ? `伤药钱 ${lost} 灵石，老头子替你垫过了，从你袋里取了。` : ""}`] },
  sect: { who: "陆小川", lines: (lost) => ["（你在山门内的石阶上醒来，伤口已被人用白布裹好）", `师兄你可算醒了！是巡山的师姐把你背回来的。${lost ? `伤药钱……我替你从袋里拿了 ${lost} 灵石。` : ""}`, "后山那种地方，下回别一个人硬闯啦。"] }
};
async function onDeath() {
  await ui.fade(true);
  if (DG.active()) {                                             // 倒在秘境里：带走一半收获，回到入口
    const ret = await DG.onDeath(); switchMap(ret.map);
    P.dead = false; P.combat = 0; P.x = ret.x; P.z = ret.z; P.face = Math.PI; applyRealm(true); P.vx = P.vz = 0; refreshHud(); save();
    gfx.target.set(P.x, groundH(P.x, P.z) + 0.8, P.z); await ui.fade(false);
    ui.talk("旁白", ["（秘境的乱流把你抛了出来。身上的伤不重，收获却丢了一半）"], null, endTalk); return;
  }
  const lost = Math.floor(S.coin * 0.1); S.coin -= lost;
  const sp = curMap().spawn;
  P.dead = false; P.combat = 0; P.x = sp.x; P.z = sp.z; P.face = sp.face; applyRealm(true); P.vx = P.vz = 0; fx.clearProjectiles(); AI.hazards.length = 0; resetFoes(); refreshHud(); save();
  gfx.target.set(P.x, groundH(P.x, P.z) + 0.8, P.z);
  await ui.fade(false);
  const wake = DEATH_TALK[mapId] || DEATH_TALK.town;
  ui.talk(wake.who, wake.lines(lost), null, endTalk);
}

/* ---------- 问剑台切磋：点到为止（气血见底判负、对手打到一成认输），出台算输 ---------- */
let duel = null;
function startDuel(rematch) {
  if (duel) return;
  const n = npcs.find((m) => m.id === "ql"); if (!n) return;
  S.duelOn = true; markNpcs();
  const f = spawnFoe(-1, ["rival", n.x, n.z]); f.duel = true; f.state = "chase"; f.cd = 1.4; f.face = Math.atan2(P.x - n.x, P.z - n.z);
  duel = { f, rematch };
  ui.zone("问剑台 · 切磋", "点到为止 · 出台者负"); sfx.warn(); ui.boss(f.d.n, 1);
}
function endDuel(win, why) {
  if (!duel) return;
  const f = duel.f, re = duel.rematch; duel = null; removeFoe(f); ui.boss(null); S.duelOn = false;
  P.hp = Math.max(P.hp, P.maxHp * 0.3); P.inv = 1.2; P.hurtT = 0; refreshHud();
  if (why === "away") { markNpcs(); return; }
  markNpcs(); sfx.quest();
  if (win) {
    if (!S.flags.duelWon) {
      S.flags.duelWon = 1; API.contrib(12); API.fav("ql", 5); API.af(8);
      ui.talk("秦烈", ["（他踉跄着退了三步，剑尖点地，脸涨得通红）……我、我认输！", "（台下一片哗然。人群后面，一位白衣老者抚须而立，正看着你）"], null, () => { checkQuests(); endTalk(); });
    } else { API.give({ coin: 30, xp: 60 }); ui.talk("秦烈", ["（他把剑一收）又输了……下个月！下个月我一定赢回来！"], null, endTalk); }
  } else ui.talk("秦烈", [why === "out" ? "（他抱着剑哈哈大笑）下台了？下台就是认输！" : "（他收剑而立，下巴抬得老高）就这？回去再练两年吧。"], null, endTalk);
}

/* ---------- 玩家：五大流派技能与通用五雷咒 ---------- */
const camR = new THREE.Vector2(Math.cos(CAM_YAW), -Math.sin(CAM_YAW)), camF = new THREE.Vector2(-Math.sin(CAM_YAW), -Math.cos(CAM_YAW));
function nearestFoe(maxD, cone) {
  let best = null, bd = maxD;
  for (const f of foes) { if (f.dead) continue; const dx = f.x - P.x, dz = f.z - P.z, d = Math.hypot(dx, dz); if (d > bd) continue; if (cone != null && Math.abs(angDiff(Math.atan2(dx, dz), P.face)) > cone && d > 1.2) continue; bd = d; best = f; }
  return best;
}
function startAttack(i) {
  const st = curStyle(S), a = st.atk[i];
  P.atkI = i; P.atkT = 0; P.atkHit = false; P.atkQueued = false; P.medT = 0;
  const t = nearestFoe(st.ranged ? 9.5 : 3.8); if (t) P.face = Math.atan2(t.x - P.x, t.z - P.z);
  P.vx = Math.sin(P.face) * a.lunge; P.vz = Math.cos(P.face) * a.lunge;
  sfx.swing(i); heroTrail.on = !st.ranged;
}
const castS1 = () => EQ.castQ();
const castS2 = () => EQ.castE();
const castS3 = () => EQ.castU();
const bolts = [];
function updateBolts() {}
function usePotion() { if (P.potCd > 0 || S.pot <= 0 || P.hp >= P.maxHp) { if (S.pot <= 0) ui.toast("没有回春丹了"); return; } S.pot--; P.potCd = 1.2; P.hp = Math.min(P.maxHp, P.hp + P.maxHp * 0.45); sfx.heal(); fx.sparkle(P.x, P.y + 0.9, P.z, 0x8be0a8, 12); ui.float("+" + Math.round(P.maxHp * 0.45), { x: P.x, y: P.y + 1.9, z: P.z }, "heal"); refreshHud(); }

/* ---------- 御剑飞行：筑基后学会《御剑术·驭空篇》即可。剑上移动快一倍、可飞过溪水；出招、闪身、挨打都会落地 ---------- */
function setFly(on, silent) {
  if (on === P.fly) return;
  if (!on && isBlocked(P.x, P.z) && !silent) { ui.toast("下方是水，落不了地"); return; }
  P.fly = on; flySword.visible = on; P.medT = 0;
  if (!on) flyRibbon.pts.length = 0;
  if (!silent) { sfx[on ? "fly" : "dash"](); if (on) { fx.flyTakeoff(P.x, P.y, P.z, P.face); ui.toast("御剑而起"); } else { fx.sparkle(P.x, P.y + 0.3, P.z, 0xbfe9ff, 10); } }
  refreshHud();
}
function toggleFly() {
  if (!S.flags.fly) return ui.toast("尚未习得《御剑术·驭空篇》（宗门宝库可换）");
  if (S.realm < 5) return ui.toast("需筑基期方能御剑");
  setFly(!P.fly);
}
const DEST = [
  { n: "青云镇 · 城门", map: "town", x: 0, z: 15.4, face: Math.PI },
  { n: "青云镇 · 观云灵台", map: "town", x: ALTAR.x - 3.4, z: ALTAR.z + 1.4, face: 0.6 },
  { n: "青云山 · 山门", map: "sect", x: 0, z: 6.2, face: Math.PI, need: "chapter1" },
  { n: "青云山 · 问剑台", map: "sect", x: 0, z: -1.2, face: Math.PI, need: "chapter1" },
  { n: "青云山 · 试炼林", map: "sect", x: SECT.FOREST.x + 3, z: SECT.FOREST.z + 5, face: Math.PI, need: "chapter1" },
  { n: "东海 · 望潮镇", map: "sea", x: 7, z: 2.5, face: Math.PI, need: "chapter2" }
];
async function flyTo(d) {
  ui.closePanel(); if (P.combat > 0) return ui.toast("脱战之后才能御剑远行");
  ui.toast("御剑远行 · " + d.n); sfx.fly();
  await travel(d.map, { x: d.x, z: d.z, face: d.face });
}

/* ---------- 大境界突破（对照文字版 bt()）：圆满之后在打坐处手动冲关。成功率 0.62 − 0.032×大境界，破境丹 +22%，拜师、宗门灵脉、职位各有小加成；失败修为 −40%、气血 −30% ---------- */
function canBreak() { const R = REALMS[S.realm]; return !!(R.gate && S.xp >= R.need && !S.flags["gate_" + R.gate] && GATES[R.gate] && GATES[R.gate](S) && REALMS[S.realm + 1]); }
function breakChance(pill) {
  const p = 0.62 - Math.min(8, majorOf(S.realm)) * 0.032 + (pill ? 0.22 : 0) + (S.flags.master ? 0.05 : 0) + (mapId === "sect" ? 0.06 : 0) + (S.sect ? RANKS[S.sect.rank].bonus * 0.2 : 0);
  return clamp(p, 0.08, 0.92);
}
function openBreak() {
  const R = REALMS[S.realm], nx = REALMS[S.realm + 1], pill = bagCount(S, "pojing");
  const body = `<p>${R.n}修为已满，可以冲击<b>${nx.n}</b>。</p><div class="row"><span>成功率</span><span>${Math.round(breakChance(false) * 100)}%</span></div><div class="row"><span>服破境丹后</span><span>${pill ? Math.round(breakChance(true) * 100) + "%" : "行囊里没有破境丹"}</span></div><p><small>失败会损失四成修为、三成气血。在青云山冲关、拜过师父、宗门职位高，成功率都会高一些。</small></p>`;
  const btn = [["直接冲关", () => tryBreak(false)]]; if (pill) btn.push(["服破境丹冲关", () => tryBreak(true)]); btn.push(["再等等", () => ui.closePanel()]);
  ui.openPanel(`冲击 · ${R.gate}`, body, btn);
}
function tryBreak(pill) {
  ui.closePanel(); const R = REALMS[S.realm]; if (pill) bagAdd(S, "pojing", -1);
  const p = breakChance(pill), ok = Math.random() < p;
  sfx.cast(); P.inv = Math.max(P.inv, 2.2);
  ui.zone(`天劫降临 · 冲击${R.gate}`, "乌云压顶 · 静守灵台");
  fx.tribulation(P.x, P.y, P.z, {
    success: ok,
    onShake: (v) => { gfx.shake = Math.max(gfx.shake, v); },
    onBolt: () => { sfx.boom(); sfx.hit(true); },
    onFinish: (win) => {
      if (win) { S.flags["gate_" + R.gate] = 1; S.flags.capToast = 0; gainXp(0, true); sfx.level(); ui.zone(`${R.gate}已成`, "大道可期"); }
      else { S.xp = Math.floor(S.xp * 0.6); P.hp = Math.max(1, P.hp - P.maxHp * 0.3); P.xp = S.xp; hero.flash = 1; sfx.hurt(); sfx.boom(); ui.zone("冲关失败", "修为受损 · 再接再厉"); }
      refreshHud(); save();
    }
  });
}

/* ---------- 交互点 ---------- */
let useTarget = null;
function extraSpots() {
  const out = [], p = S.sect && taskProgress(S);
  if (p && p.T.spot && !S.sect.task.done && mapId === "sect") out.push({ x: p.T.spot[0], z: p.T.spot[1], r: 1.8, text: p.T.spot[2], fn: () => { S.sect.task.done = 1; ui.toast("洒扫完毕 · 回任务榜交付"); sfx.pickup(); checkQuests(); } });
  if (mapId === "sect" && S.q.s3 === 0 && !bagCount(S, "tassel")) out.push({ x: 0.9, z: 16.2, r: 1.5, text: "拾取剑穗", fn: () => { API.bag("tassel", 1); sfx.pickup(); } });
  out.push(...openWorldSpots(G));
  return out;
}
const ORE_KINDS = { iron: 1, copper: 1, iceiron: 1 };
function findUse() {
  let best = null, bd = 2.3;
  for (const n of npcs) { if (!n.a.root.visible) continue; const d = Math.hypot(n.x - P.x, n.z - P.z); if (d < bd) { bd = d; best = { t: "npc", n, text: "交谈" }; } }
  for (const h of herbs) { if (!h.g.visible) continue; const d = Math.hypot(h.x - P.x, h.z - P.z); if (d < Math.min(bd, 1.55)) { bd = d; best = { t: "herb", h, text: ORE_KINDS[h.kind] ? "采矿" : "采集" }; } }
  for (const c of chests) { if (c.open) continue; const d = Math.hypot(c.x - P.x, c.z - P.z); if (d < Math.min(bd, 1.7)) { bd = d; best = { t: "chest", c, text: "开箱" }; } }
  for (const s of [...extraSpots(), ...DG.spots()]) { const d = Math.hypot(s.x - P.x, s.z - P.z); if (d < Math.min(bd, s.r)) { bd = d; best = { t: "spot", s, text: s.text }; } }
  if (!best && W.altar && Math.hypot(W.altar.x - P.x, W.altar.z - P.z) < 1.6 && P.combat <= 0) best = { t: "altar", text: P.medT > 0 ? "收功" : canBreak() ? "冲击" + REALMS[S.realm].gate : "打坐" };
  if (!best) for (const p of W.portals || []) if (Math.hypot(p.x - P.x, p.z - P.z) < p.r) best = { t: "portal", p, text: p.text };
  return best;
}
function doUse() {
  const u = useTarget; if (!u) return;
  if (u.t === "npc") return openTalk(u.n);
  if (u.t === "spot") return u.s.fn();
  if (u.t === "herb") {
    const k = u.h.kind, itemId = k === "red" ? "redherb" : ORE_KINDS[k] ? k : "herb", isOre = !!ORE_KINDS[k];
    u.h.g.visible = false; u.h.respawn = k === "iceiron" ? 110 : k === "red" ? 90 : 70;
    bagAdd(S, itemId, 1);
    if (PETS.active() && Math.random() < 0.5) { bagAdd(S, itemId, 1); ui.toast("灵兽多寻得一份"); }
    isOre ? sfx.hit(false) : sfx.pickup();
    isOre ? fx.sparkle(u.h.x, u.h.g.position.y + 0.35, u.h.z, 0xffe29a, 10) : fx.leaves(u.h.x, u.h.g.position.y + 0.3, u.h.z);
    ui.float(`${ITEMS[itemId].n} +1`, { x: u.h.x, y: u.h.g.position.y + 1, z: u.h.z }, "info");
    checkQuests(); return;
  }
  if (u.t === "chest") { const c = u.c; c.open = true; S.chest[c.id] = 1; sfx.open(); sfx.quest(); fx.sparkle(c.x, c.g.position.y + 0.6, c.z, 0xffe9a0, 18); API.give(c.loot); save(); return; }
  if (u.t === "portal") { const p = u.p; if (p.dungeon) { if (P.fly) setFly(false); DG.enter(p.dungeon); return; } if (p.needFlag && !S.flags[p.needFlag]) { ui.toast(p.deny || "此路暂时不通"); return; } if (P.combat > 0) { ui.toast("脱战之后才能离开"); return; } travel(p.to); return; }
  if (u.t === "altar") { if (P.medT > 0) { P.medT = 0; return; } if (canBreak()) return openBreak(); if (P.fly) setFly(false); P.medT = 0.001; P.vx = P.vz = 0; sfx.cast(); ui.toast(S.realm === 0 ? "你在阵心盘膝坐下，灵气自四面涌来……" : "闭目静修 · 时辰加速流逝，修为缓缓增长"); }
}

/* ---------- 玩家更新 ---------- */
function updatePlayer(dt) {
  if (P.dead) { P.deadT += dt; animateHumanoid(hero, dt, { dead: P.deadT / 0.6 }); return; }
  P.cd1 = Math.max(0, P.cd1 - dt); P.cd2 = Math.max(0, P.cd2 - dt); P.cd3 = Math.max(0, P.cd3 - dt); P.dashCd = Math.max(0, P.dashCd - dt); P.potCd = Math.max(0, P.potCd - dt); P.inv = Math.max(0, P.inv - dt); P.hurtT = Math.max(0, P.hurtT - dt); P.castT = Math.max(0, P.castT - dt); P.combat = Math.max(0, P.combat - dt); P.comboT = Math.max(0, P.comboT - dt);
  const busy = ui.dlgOpen || ui.panelOpen;
  const [ax, ay] = busy ? [0, 0] : input.axis();
  const mag = Math.min(1, Math.hypot(ax, ay));
  let wx = camR.x * ax - camF.x * ay, wz = camR.y * ax - camF.y * ay; const wl = Math.hypot(wx, wz) || 1; wx /= wl; wz /= wl;
  const land = () => { if (P.fly) setFly(false); return !P.fly; };     // 出手前先落地（水面上落不了就不出手）

  const atkArr = EQ.atkData();
  if (!busy) {
    if (input.take("use")) doUse();
    if (input.take("fly")) toggleFly();
    if (input.take("pot")) usePotion();
    if (input.take("s1") && land()) castS1();
    if (input.take("s2") && land()) castS2();
    if (input.take("s3") && land()) castS3();
    if (input.take("dash") && P.dashCd <= 0 && P.medT <= 0 && land()) { P.dashT = 0.24; P.dashCd = 0.75; P.inv = Math.max(P.inv, 0.3); P.atkI = -1; heroTrail.on = false; if (mag > 0.2) P.face = Math.atan2(wx, wz); P.vx = Math.sin(P.face) * 15; P.vz = Math.cos(P.face) * 15; sfx.dash(); fx.dust(P.x, P.y + 0.1, P.z, 6); P.medT = 0; }
    if (input.take("atk") && P.medT <= 0 && land()) { if (P.atkI < 0 && P.dashT <= 0) startAttack(P.comboT > 0 ? (P.lastAtk + 1) % atkArr.length : 0); else if (P.atkI >= 0) P.atkQueued = true; }
  }
  // 打坐 / 闭关：回复，时辰加速，修为缓慢增长（宗门职位、灵脉、道侣与法器加成）
  const eq = calcEquipStats(S), mpRegenMul = eq.procs.regen ? 1.4 : 1;
  if (P.medT > 0) {
    P.medT += dt; if (mag > 0.3) P.medT = 0;
    P.hp = Math.min(P.maxHp, P.hp + P.maxHp * 0.12 * dt); P.mp = Math.min(P.maxMp, P.mp + P.maxMp * 0.2 * mpRegenMul * dt);
    if (Math.random() < dt * 14) { const a = Math.random() * 6.283, r = 2.2; fx.add({ x: P.x + Math.cos(a) * r, y: P.y + 0.3 + Math.random() * 1.4, z: P.z + Math.sin(a) * r, vx: -Math.cos(a) * 2.2, vy: 0.2, vz: -Math.sin(a) * 2.2, life: 0.9, size: 0.08, color: 0x9ff2ff, glow: 1, shrink: true }); }
    if (S.realm === 0 && P.medT > 3.2) {
      S.realm = 1; S.xp = 0; P.xp = 0; breakthrough(); S.flags.ycs = 1; P.medT = 0;
      const sid0 = EQ.curStyleId();
      const firstGf = { sword: "gf_sword_bolt", saber: "gf_saber_wave", gourd: "gf_gourd_orbit", mage: "gf_mage_ice", body: "gf_body_shield" }[sid0] || "gf_sword_bolt";
      EQ.learnGongfa(firstGf, true);
      ui.toast("引气入体 · 领悟本门入门功法，可在菜单「功法」查看与修炼");
      checkQuests(); save();
    }
    else if (S.realm > 0 && P.medT > 1) {
      const R = REALMS[S.realm], need = R.need || 1000, lm = curMap().id === "sect" ? 1.6 : 1, rk = S.sect ? 1 + RANKS[S.sect.rank].bonus : 1, dl = S.flags.daolv ? 1.1 : 1;
      P.medXp += need / (30 + 14 * S.realm) / 16 * 3 * lm * rk * dl * (1 + eq.cult) * dt;
      if (P.medXp >= 5) { const n = Math.floor(P.medXp); P.medXp -= n; gainXp(n, true); ui.float("+" + n + " 修为", { x: P.x, y: P.y + 2.0, z: P.z }, "info"); }
    }
    refreshHud();
  }
  // 攻击（六大修行路线各自独立段数、骨骼动作与路线被动）
  if (P.atkI >= 0) {
    const a = atkArr[P.atkI] || atkArr[0]; P.atkT += dt;
    if (!P.atkHit && P.atkT >= a.hit) { P.atkHit = true; EQ.onAttackHit(P.atkI); }
    if (P.atkT > a.hit + 0.1) heroTrail.on = false;
    if (P.atkI >= 0 && P.atkT >= a.dur * (P.atkQueued ? 0.78 : 1)) { const i = P.atkI; P.lastAtk = i; P.comboT = 0.56; P.atkI = -1; heroTrail.on = false; if (P.atkQueued) startAttack((i + 1) % atkArr.length); }
  }
  // 移动
  let speed = 0; const maxSp = (P.fly ? 11 : 5.3 * (1 + eq.spd)) * DEV.speedMul();
  if (P.dashT > 0) { P.dashT -= dt; if (Math.random() < 0.6) fx.add({ x: P.x, y: P.y + 0.8, z: P.z, vx: 0, vy: 0, vz: 0, life: 0.2, size: 0.3, color: 0xdff3ff, glow: 1, shrink: true }); if (P.dashT <= 0) { P.vx *= 0.25; P.vz *= 0.25; } }
  else if (P.atkI >= 0 || P.hurtT > 0.12) { const k = Math.pow(0.0006, dt); P.vx *= k; P.vz *= k; }
  else if (P.medT > 0) { P.vx = P.vz = 0; }
  else {
    const sp = maxSp * mag; const tvx = wx * sp, tvz = wz * sp, k = 1 - Math.pow(P.fly ? 0.02 : 0.00002, dt);
    P.vx += (tvx - P.vx) * k; P.vz += (tvz - P.vz) * k;
    if (mag > 0.15) { const tf = Math.atan2(wx, wz); P.face += angDiff(tf, P.face) * Math.min(1, dt * (P.fly ? 7 : 16)); }
    speed = Math.min(1, Math.hypot(P.vx, P.vz) / maxSp);
    if (P.fly) {
      fx.pushRibbon(flyRibbon, P.x - Math.sin(P.face) * 0.55, P.y + 0.08, P.z - Math.cos(P.face) * 0.55, P.face, speed > 0.25, dt);
      if (speed > 0.2 && Math.random() < dt * 28) fx.add({ x: P.x - Math.sin(P.face) * 0.8 + (Math.random() - 0.5) * 0.35, y: P.y + 0.05, z: P.z - Math.cos(P.face) * 0.8 + (Math.random() - 0.5) * 0.35, vx: 0, vy: 0.2, vz: 0, life: 0.45, size: 0.12, color: Math.random() < 0.5 ? 0xffffff : 0x8be8ff, glow: 1, shrink: true });
    } else {
      fx.pushRibbon(flyRibbon, P.x, P.y, P.z, P.face, false, dt);
      if (speed > 0.3) { P.stepT -= dt * speed; if (P.stepT <= 0) { P.stepT = 0.3; sfx.step(); if (Math.random() < 0.5) fx.dust(P.x, P.y + 0.05, P.z, 1); } }
    }
  }
  const pos = { x: P.x, z: P.z }; resolveMove(pos, P.x + P.vx * dt, P.z + P.vz * dt, 0.34, P.fly);
  for (const n of npcs) { if (!n.a.root.visible) continue; const dx = pos.x - n.x, dz = pos.z - n.z, d = Math.hypot(dx, dz); if (d < 0.7 && d > 1e-3) { pos.x = n.x + dx / d * 0.7; pos.z = n.z + dz / d * 0.7; } }
  if (P.dashT <= 0) for (const f of foes) { if (f.dead) continue; const dx = pos.x - f.x, dz = pos.z - f.z, d = Math.hypot(dx, dz), m = f.d.r + 0.32; if (d < m && d > 1e-3) { pos.x = f.x + dx / d * m; pos.z = f.z + dz / d * m; } }
  P.x = pos.x; P.z = pos.z;
  const gy = P.fly ? Math.max(groundH(P.x, P.z), -0.38) + 0.7 + Math.sin(T * 2.2) * 0.06 : groundH(P.x, P.z);
  P.y += (gy - P.y) * Math.min(1, dt * (P.fly ? 6 : 18));
  if (P.combat <= 0 && P.medT <= 0) { P.regenT += dt; if (P.regenT > 0.25) { P.regenT = 0; const h0 = P.hp, m0 = P.mp; P.mp = Math.min(P.maxMp, P.mp + P.maxMp * 0.012 * mpRegenMul); P.hp = Math.min(P.maxHp, P.hp + P.maxHp * 0.004); if (h0 !== P.hp || m0 !== P.mp) refreshHud(); } }
  hero.root.position.set(P.x, P.y, P.z); if (!EQ.isSpinning()) hero.root.rotation.y = P.face;
  if (P.fly) { flySword.rotation.z = Math.sin(T * 1.7) * 0.05 - angDiff(Math.atan2(P.vx, P.vz), P.face) * 0.2 * speed; flySword.userData.glow.material.opacity = 0.3 + 0.2 * speed; }
  animateHumanoid(hero, dt, { speed, fly: P.fly, armed: !P.fly && (P.combat > 0 || P.castT > 0), superArmor: EQ.curStyleId() === "saber" && P.atkI >= 0, attack: P.atkI >= 0 ? { i: P.atkI, t: P.atkT / atkArr[P.atkI].dur } : null, dash: P.dashT > 0 ? 1 - P.dashT / 0.24 : 0, hurt: P.hurtT / 0.3, cast: P.castT > 0 ? 1 - P.castT / (P.castT > 0.3 ? 0.7 : 0.3) : 0, sit: P.medT > 0 });
  hero.root.visible = !(P.inv > 0 && P.dashT <= 0 && P.hurtT <= 0 && Math.floor(performance.now() / 60) % 2 === 0 && P.castT <= 0);
}

/* ---------- 敌人 AI（foe-ai.js） ---------- */
const AI = createFoeAI({
  P, foes, fx, sfx, ui, gfx, hurtPlayer, spawnFoe, removeFoe,
  busy: () => traveling, safe: (m) => nearAltar(m), dlgOpen: () => ui.dlgOpen,
  onAggro(f) { if (f.d.quad && f.d.quad !== "rat" && Math.random() < 0.4) sfx.howl(); if (f.d.intro) { sfx.warn(); ui.zone(...f.d.intro); } }
});

/* ---------- 菜单（宗门任务榜 / 宝库 / 丹房已拆至 panels.js） ---------- */
function dateText() { const t = timeOf(S.clock), m = (t.day - 1) % 12; return { year: Math.floor((t.day - 1) / 12) + 1, season: SEASONS[m], phase: t.phase }; }
function menuNames() { return ["状态", "装备", "功法", "任务", "行囊", "人物", ...((S.pets || []).length ? ["灵兽"] : []), ...(S.sect && S.sect.joined ? ["宗门"] : []), ...(S.flags.fly ? ["远行"] : []), "成就", "设置"]; }
function openMenu(tab = 0) {
  sfx.open();
  const r = REALMS[S.realm], au = audioState(), dt = dateText(), acts = [];
  const ach = ACH.pending(), names = menuNames();
  if (typeof tab === "string") tab = Math.max(0, names.indexOf(tab));
  const tabs = names.map((n, i) => [n === "成就" && ach ? `成就·${ach}` : n, () => openMenu(i), tab === i]), name = names[tab];
  const reopen = () => openMenu(tab);
  const row = (a, b) => `<div class="row"><span>${a}</span><span>${b}</span></div>`;
  let body = "";
  if (name === "状态") {
    ensureEquip(S); const st = curStyle(S), eq = calcEquipStats(S);
    const isRuyi = S.eq.w === "w_ruyi";
    const skList = [
      isRuyi ? st.q.n : (S.slots?.q ? `Q·${S.slots.q.replace("gf_", "")}` : ""),
      isRuyi ? st.e.n : "",
      S.flags.fly ? "驭空" : ""
    ];
    const gfCnt = S.gf ? Object.keys(S.gf).length : 1;
    const gearLine = [EQUIP[S.eq.w]?.n, EQUIP[S.eq.a]?.n, S.eq.b ? EQUIP[S.eq.b]?.n : "无法器"].join(" · ");
    body = row("道号 / 路线", `${S.name} · ${st.n}`) + row("境界", r.n) + row("修为", r.need ? `${S.xp} / ${r.need}${r.gate && S.xp >= r.need ? "（瓶颈）" : ""}` : "已至上限")
      + row("气血 / 灵力", `${Math.ceil(P.hp)}/${P.maxHp} · ${Math.ceil(P.mp)}/${P.maxMp}`) + row("攻击 / 减伤", `${P.atk} · ${Math.round(eq.def * 100)}%`)
      + row("披挂", gearLine) + row("已修功法", `${gfCnt} 门（见「功法」页自由配招）` + (skList.filter(Boolean).length && isRuyi ? ` · 奇兵技:${st.q.n}/${st.e.n}` : "")) + row("宗门", S.sect && S.sect.joined ? `青云宗 · ${rankOf(S).n}` : "散修")
      + (S.flags.master ? row("师承", `清虚真人 · 师父好感 ${S.af || 0}`) : "") + row("丹术 / 锻造", `${alcLevel(S)} 级 / ${S.frg || 0} 件`)
      + row("斩敌", S.kills) + row("时日", `第 ${dt.year} 年 · ${dt.season} · ${dt.phase}`);
  }
  if (name === "装备") { const pg = EQ.menuPage(reopen); body = pg.body; acts.push(...pg.acts); }
  if (name === "功法") { const pg = EQ.gongfaPage(reopen); body = pg.body; acts.push(...pg.acts); }
  if (name === "任务") { body = questHtml().replace(/<small>/g, '<small style="color:#5a4f3e">') || "<p>眼下没有要紧的事。</p>"; const done = Object.keys(QUESTS).filter((k) => S.q[k] === "done").map((k) => QUESTS[k].n); if (done.length) body += `<p style="margin-top:1em"><small>已完成：${done.join("、")}</small></p>`; }
  if (name === "行囊") {
    body = row(`${coinIcon()} 灵石`, S.coin);
    bagList(S).forEach(([id, c]) => {
      const it = ITEMS[id], k = acts.length;
      if (it.use) acts.push(() => useItem(id));
      body += `<div class="li">${itemIcon(id)}<div><b>${it.n}</b> ×${c}<br><small>${it.d}</small></div>${it.use ? `<button class="op" data-i="${k}">服用</button>` : ""}</div>`;
    });
    if (!bagList(S).length) body += "<p>行囊空空。</p>";
  }
  if (name === "人物") {
    if (S.fav.sxc_s) S.fav.sxc = Math.max(S.fav.sxc || 0, S.fav.sxc_s);
    const ids = Object.keys(S.fav).filter((id) => NPCS[id] && id !== "sxc_s");
    body = (COMP.active() ? `<div class="row"><span>同游</span><span>${COMP.statusLine()}</span></div>` : `<p><small>好感够了的人可以邀来同游（顾青禾：成为知己；云裳：第二章后）。</small></p>`) + (ids.length ? "" : "<p>还没结识什么人。</p>");
    for (const id of ids) { const d = NPCS[id], f = S.fav[id] || 0, rel = S.rel && S.rel[id], pu = portraitUrl(d.look); body += `<div class="li">${pu ? `<span class="npc-slot"><img src="${pu}" alt="" onerror="this.parentElement.style.display='none'"></span>` : ""}<div><b>${d.n}</b> <small>${d.tt}</small><br><small>好感 ${f} · ${tierOf(f)}${d.romance && rel ? ` · <span class="heart">情缘 ${STAGES[rel.stage]}</span>` : ""}${d.like ? " · 喜好 " + d.like.split("").map((c) => ({ h: "灵草", o: "矿料", c: "妖丹", d: "丹药", g: "雅物" }[c])).join("/") : ""}</small></div></div>`; }
  }
  if (name === "宗门") {
    const sc = S.sect, nx = RANKS[sc.rank + 1], p = taskProgress(S);
    body = row("职位", rankOf(S).n) + row("累计 / 可用贡献", `${sc.st} / ${sc.sc}`) + row("宗内修炼加成", `+${Math.round(rankOf(S).bonus * 100)}%`) + row("坊市折扣", `${Math.round(rankOf(S).disc * 100)} 折`) + row("年俸", `${rankOf(S).pay} 灵石（大殿严长老处领取）`)
      + (nx ? row("下一职位", `${nx.n}：贡献 ${nx.st} · ${REALMS[nx.realm] ? REALMS[nx.realm].n : "更高境界"}${nx.exam ? " · " + nx.exam : ""}`) : "") + (p ? row("当前宗门任务", `${p.T.n} ${p.have}/${p.need}`) : "");
  }
  if (name === "远行") {
    body = "<p>御剑凌空，往返各地。须脱战。</p>";
    DEST.filter((d) => !d.need || S.flags[d.need]).forEach((d) => { const k = acts.length; acts.push(() => flyTo(d)); body += `<div class="li"><div><b>${d.n}</b></div><button class="op" data-i="${k}">启程</button></div>`; });
  }
  if (name === "灵兽") { const pg = PETS.menuPage(reopen); body = pg.body; acts.push(...pg.acts); }
  if (name === "成就") { const pg = ACH.menuPage(reopen); body = pg.body; acts.push(...pg.acts); }
  if (name === "设置") body = `<p>进度会自动保存在本机。在菜单「装备」页切换不同兵器可体验<b>剑修(4段)、刀修(3段霸体)、棍修(成长型如意棒)、养剑葫芦(4段剑指)、纯法修(3段引灵)、体修(5段武道)</b>六种截然不同的普攻路线；在菜单<b>「功法」</b>页可自由将收集到的 18 门功法装配到 Q / E / U 槽并修炼升重。</p><p><b>触屏</b>：左半屏摇杆移动；右下普攻与 Q / E / U 三槽功法，「闪」闪身无敌，「丹」服回春丹。</p><p><b>键盘</b>：WASD 移动 · J 普攻 · 空格/K 闪身 · Q / E / U 三槽功法神通 · V 御剑飞行 · R 服丹 · F 交互 · Esc 菜单。</p>`;
  const btn = [["继续", () => ui.closePanel()]];
  if (name === "设置") { btn.unshift([`音效：${au.sfx ? "开" : "关"}`, () => { setAudio({ sfx: !au.sfx }); saveOpt(); openMenu(tab); }], [`配乐：${au.bgm ? "开" : "关"}`, () => { setAudio({ bgm: !au.bgm }); saveOpt(); openMenu(tab); }]); btn.push(["回标题", async () => { save(); ui.closePanel(); await ui.fade(true); toTitle(); ui.fade(false); }]); }
  ui.openPanel("九天仙途 · 青云篇", body, btn, tabs, acts);
}
function useItem(id) {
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
try { const o = JSON.parse(localStorage.getItem("jt3d.opt")); if (o) setAudio(o); } catch (_) {}
document.getElementById("btn-menu").addEventListener("click", () => { if (mode === "play" && !ui.dlgOpen) openMenu(0); });
document.getElementById("quest").addEventListener("click", () => { if (mode === "play" && !ui.dlgOpen && !ui.panelOpen) openMenu("任务"); });

/* ---------- 标题 / 开局 ---------- */
let mode = "title", titleT = 0, zoneName = "";
function toTitle() {
  if (mapId !== "town") switchMap("town");
  mode = "title"; ui.hud(false); ui.closePanel(); ui.boss(null); setMood("town"); hero.root.visible = false; guide.visible = false; PETS.despawn(); COMP.despawn();
  const has = !!load();
  ui.title([...(has ? [["继续仙途", () => begin(load())]] : []), [has ? "重新开始" : "踏入仙途", () => { if (has && !confirm("重新开始会覆盖现有进度，确定？")) return; begin(newSave()); }], ["⚡ 调试选关直入", () => DEV.openTitlePresets()]]);
}
async function begin(s) {
  initAudio(); sfx.quest();
  await ui.fade(true);
  S = s; ensureEquip(S); S.duelOn = false; if (S.flags.chapter1 && S.q.c2m1 == null) S.q.c2m1 = 0; if (S.flags.chapter2 && S.q.c3m1 == null) S.q.c3m1 = 0;           // 老存档：第一章已通关的直接接上第二章
  EQ.clearOrbit(); setHeroLook(S.sect && S.sect.joined ? "hero_sect" : "hero", true); P.fly = false; flySword.visible = false;
  switchMap(S.map || "town"); P.x = S.x; P.z = S.z; P.y = groundH(P.x, P.z); P.face = Math.PI; P.xp = S.xp; P.name = S.name; P.dead = false; P.vx = P.vz = 0; P.atkI = -1; P.medT = 0;
  applyRealm(false); P.hp = clamp(S.hp, 1, P.maxHp); P.mp = clamp(S.mp, 0, P.maxMp);
  for (const h of herbs) { h.g.visible = true; h.respawn = 0; }
  hero.root.visible = true;
  ui.hideTitle(); ui.hud(true); refreshHud(); checkQuests(); mode = "play"; zoneName = "";
  gfx.target.set(P.x, P.y + 0.8, P.z);
  await ui.fade(false);
  if (S.time < 1) ui.talk("旁白", ["玄黄界，九州环四海。灵潮复苏之年，你孤身来到中州边陲的青云镇。", "行囊里只有一柄旧剑、两枚回春丹，和三十块灵石。", "先去镇子北头的醉仙楼，找掌柜打听打听吧。"], null, endTalk);
}
input.pad.classList.add("hide");

/* ---------- 主循环 ---------- */
let last = performance.now(), T = 0, syncT = 0;
const followPos = new THREE.Vector3();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (window.__jt.paused) { gfx.updateCamera(0); gfx.render(); ui.updateLabels(); return; }   // 调试：冻结逻辑只渲染（近景截图用）
  tick(dt, true);
}
/** 推进一帧。draw=false 时只跑逻辑不渲染（自动化测试用） */
function tick(dt, draw) {
  T += dt;
  for (const f of W.anim) f(T);
  if (mode === "title") {
    titleT += dt; const a = titleT * 0.06;
    gfx.setZoom(0.62); gfx.target.set(Math.sin(a) * 5, 1.5, 1 + Math.cos(a) * 4);
    for (const n of npcs) { n.a.root.rotation.y = n.baseFace; animateHumanoid(n.a, dt, { speed: 0 }); n.label.on = false; }
    applySky(W, gfx, curMap().sky, timeOf(DAY_LEN * 0.3));
    fx.ambient(dt, W, gfx.target.x, gfx.target.z, T); fx.update(dt, gfx.cam);
  } else {
    if (hitStop > 0) { hitStop -= dt; dt = dt * 0.05; }
    S.time += dt; S.clock += dt * (P.medT > 0.5 ? 30 : 1);
    const tm = timeOf(S.clock); if (curMap().fixedLight) { gfx.scene.background.set(curMap().sky); gfx.fsMat.uniforms.tint.value.set(1, 1, 1); } else applySky(W, gfx, curMap().sky, tm); fx.applySkyMod(gfx.fsMat.uniforms.tint.value); ui.setClock(`${SEASONS[(tm.day - 1) % 12]} · ${tm.phase}`);
    if (input.take("menu") && !ui.dlgOpen) { if (ui.panelOpen) ui.closePanel(); else openMenu(0); }
    if (ui.dlgOpen && (input.take("use") || input.take("atk"))) ui.advance();
    updatePlayer(dt);
    for (let i = foes.length - 1; i >= 0; i--) if (foes[i]) AI.update(foes[i], dt);
    AI.updateHazards(dt); updateBolts(dt); EQ.update(dt); DEV.update(); PETS.update(dt); COMP.update(dt); DG.update(dt); ACH.update(dt);
    for (let i = respawns.length - 1; i >= 0; i--) { const r = respawns[i], sp = spawnList()[r.i]; r.t -= dt; if (r.t <= 0 && sp && Math.hypot(sp[1] - P.x, sp[2] - P.z) > 16) { respawns.splice(i, 1); if (!foes.some((f) => f.i === r.i)) spawnFoe(r.i); } }
    syncT -= dt; if (syncT <= 0) { syncT = 1; syncSpawns(); }
    // 后山结界：顾青禾托付之后，入夜才会变薄可过；第二章通关后常开
    if (W.barrier) { const open = !!S.flags.chapter2 || (!!S.flags.c2gate && tm.night > 0.5); W.barrier.box.off = open; W.barrier.mesh.visible = W.barrier.runes.visible = !open; }
    if (duel && Math.hypot(P.x - SECT.ARENA.x, P.z - SECT.ARENA.z) > SECT.ARENA.r + 2.5) endDuel(false, "out");
    for (const n of npcs) { if (!n.a.root.visible) continue; const near = Math.hypot(P.x - n.x, P.z - n.z) < 4.5; const tf = near || talkNpc === n ? Math.atan2(P.x - n.x, P.z - n.z) : n.baseFace; n.face += angDiff(tf, n.face) * Math.min(1, dt * 5); n.a.root.rotation.y = n.face; animateHumanoid(n.a, dt, { speed: 0, talk: talkNpc === n, speak: talkNpc === n && !!ui._typing && !/^（[^）]*）$/.test(ui._full || "") }); }
    for (const h of herbs) { if (!h.g.visible) { h.respawn -= dt; if (h.respawn <= 0) h.g.visible = true; continue; } const u = h.g.userData; u.bud.rotation.y = T * 2; u.bud.position.y = 0.42 + Math.sin(T * 3 + h.i) * 0.05; u.halo.material.opacity = 0.3 + Math.sin(T * 3 + h.i) * 0.2; }
    for (const c of chests) { const lid = c.g.userData.lid; lid.rotation.x += ((c.open ? -1.9 : 0) - lid.rotation.x) * Math.min(1, dt * 8); }
    useTarget = ui.dlgOpen || ui.panelOpen || P.dead ? null : findUse(); ui.setUse(useTarget ? useTarget.text : null);
    ui.setCd("#b-s1", P.cd1 / EQ.qCd()); ui.setCd("#b-s2", P.cd2 / EQ.eCd()); ui.setCd("#b-s3", P.cd3 / EQ.uCd()); ui.setCd("#b-dash", P.dashCd / 0.75); ui.setCd("#b-pot", P.potCd / 1.2);
    document.getElementById("b-s1").classList.toggle("off", S.realm < 1);
    // 区域、配乐与剧情触发
    const z = zoneOf(P.x, P.z); if (z !== zoneName) { zoneName = z; ui.zone(z); }
    if (z === "后山剑冢" && S.q.c2m4 === 1 && !S.flags.tombSeen && tm.night > 0.5) { S.flags.tombSeen = 1; ui.talk("旁白", ["（剑冢里插满了残剑，紫黑色的雾贴着地面流淌。断剑碑前站着一个人，背对着你）", "（他身上的外门服已经被血浸透，脖颈上爬满了黑色的鳞片）"], null, () => { checkQuests(); endTalk(); }); }
    const fighting = foes.some((f) => !f.dead && (f.state === "chase" || f.state === "wind" || f.state === "strike")), bossOn = foes.some((f) => !f.dead && (f.d.boss || f.duel) && f.state !== "idle" && f.state !== "return");
    if (fighting) P.combat = Math.max(P.combat, 1.5);
    setMood(bossOn ? "boss" : fighting ? "battle" : curMap().calm.includes(z) ? "town" : "wild");
    // 镜头（御剑时稍微拉远）
    const lead = P.fly ? 1.8 : 1.1, vs = Math.min(1, Math.hypot(P.vx, P.vz) / 5); followPos.set(P.x + Math.sin(P.face) * lead * vs, P.y + 0.9, P.z + Math.cos(P.face) * lead * vs);
    gfx.target.lerp(followPos, 1 - Math.pow(0.002, dt)); gfx.setZoom(gfx.zoom + ((ui.dlgOpen ? 1.25 : P.medT > 0 ? 1.15 : bossOn ? 0.86 : P.fly ? 0.82 : 1) - gfx.zoom) * Math.min(1, dt * 3));
    updateGuide(T);
    fx.ambient(dt, W, P.x, P.z, T); fx.update(dt, gfx.cam);
    saveT += dt; if (saveT > 6) { saveT = 0; save(); }
    input.endFrame();
  }
  W.sun.target.position.copy(gfx.target); W.sun.position.copy(gfx.target).addScaledVector(W.sunDir, 50);
  gfx.updateCamera(dt); if (draw) { gfx.render(); ui.updateLabels(); }
}
addEventListener("pagehide", save); document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });
window.JT_BACK = function () { if (mode !== "play") return false; if (ui.panelOpen) { ui.closePanel(); return true; } if (ui.dlgOpen) { ui.advance(); return true; } openMenu(0); return true; };
window.__jt = { get S() { return S; }, P, foes, npcs, gfx, ui, fx, input, begin, newSave, damageFoe, API, tick, startAttack, castS1, castS2, castS3, flyRibbon, get hero() { return hero; }, openTalk, travel, switchMap, openMenu, startDuel, setFly, AI, TALK, QUESTS, FOES, EQUIP, STYLES, grantGear, onEquipChange, timeOf,
  get mapId() { return mapId; }, get W() { return W; }, paused: false, actors: { makeHumanoid, animateHumanoid, makeWolf, animateWolf, makeHerb, addSilhouette }, THREE, sim(sec, step = 1 / 60) { for (let t = 0; t < sec; t += step) tick(step, false); tick(0.0001, true); } };
/* ---------- 子系统装配：装备与五流派 / 开放剧情 / 面板 / 灵兽 / 同游 / 成就 / 秘境 ---------- */
const G = { get S() { return S; }, P, foes, fx, sfx, ui, gfx, API, get hero() { return hero; }, get mapId() { return mapId; }, get W() { return W; }, AI,
  begin, newSave, openMenu, isPlay: () => mode === "play", enterDungeon: (id) => { if (P.fly) setFly(false); DG.enter(id); },
  groundH, damageFoe, killFoe, spawnFoe, removeFoe, hurtPlayer, gainXp, refreshHud, save, travel, today, checkQuests, onEquipChange,
  inDuel: () => !!duel, refreshNpcs: () => markNpcs(), refreshQuest: () => ui.setQuest(questHtml()), onPetChange: () => { applyRealm(false); refreshHud(); }, petChestMul: () => PETS.chestMul() };
const EQ = createEquipRuntime(G), PANELS = createPanels(G), PETS = createPets(G), COMP = createCompanion(G), ACH = createAchieve(G), DG = createDungeon(G), DEV = createDevTools(G);
G.EQ = EQ; G.PANELS = PANELS; G.DEV = DEV;
const OPEN_TALK = buildOpenTalk(G);
Object.assign(window.__jt, { EQ, PANELS, OPEN_TALK, DEV, openDev: DEV.openDev, openBoard: PANELS.openBoard, openTreasury: PANELS.openTreasury, openAlchemy: PANELS.openAlchemy, PETS, COMP, ACH, DG, G });
switchMap("town");
toTitle();
requestAnimationFrame(frame);
