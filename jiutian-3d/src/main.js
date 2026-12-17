import { awardKill } from "./combat-rewards.js";
import { adjustFoeDamage, burning, fate, relationGain } from "./ziwei-bonus.js";
import { mountExtensions } from "./extensions.js";
import { wakeDialogue } from "./wake-dialogue.js";
import { mountCityGear } from "./gear-visuals.js";
import { createChapter3 } from "./chapter3.js";
import { makeMarine } from "./sea-actors.js";
// 入口：主循环、玩家操控、战斗结算、任务推进、存档、地图切换，以及昼夜、宗门、情缘、三槽装备与六流派、开放剧情网装配。
import { createMovement, ensureMovement } from "./movement-arts.js";
import { createTribulation } from "./tribulation.js";
import { createChapter4 } from "./chapter4.js";
import { updateCombatHud } from "./combat-hud.js";
import { showMenu } from "./menu.js";
import { mainTarget, missionLog, updateMarkers } from "./objectives.js";
import { newSave, migrateSave, landing, load, persist } from "./save-state.js";
import { disposeTree, Gfx, THREE, CAM_YAW, glowMat, LAYER_FX } from "./gfx.js";
import { enterMap, curMap, MAPS, groundH, resolveMove, zoneOf, isBlocked } from "./world.js";
import { SECT } from "./map-sect.js";
import { makeHumanoid, animateHumanoid, makeWolf, animateWolf, makeHerb, makeChest, addSilhouette, makeFlyingSword } from "./actors.js";
import { portrait } from "./portrait.js";
import { Fx } from "./fx.js";
import { initAudio, sfx, setMood, setAudio } from "./audio.js";
import { Input } from "./input.js";
import { UI } from "./ui.js";
import { NPC_BARKS } from "./npc-barks.js";
import { REALMS, SKILLS, FOES, SPAWNS, NPCS, QUESTS, TALK, CHESTS, GATES } from "./data.js";
import { DAY_LEN, SEASONS, timeOf, applySky } from "./daytime.js";
import { createFoeAI } from "./foe-ai.js";
import { ITEMS, bagAdd, bagCount, bagList, itemIcon } from "./items.js";
import { RANKS, rankOf, sectInit, taskProgress, salaryDue } from "./sect.js";
import { tierOf, relOf, chat, gift, addQy, stageCheck, STAGES } from "./relation.js";
import { createPets } from "./pets.js";
import { createCompanion } from "./companion.js";
import { createAchieve } from "./achieve.js";
import { createDungeon } from "./dungeon.js";
import { EQUIP, STYLES, ensureEquip, curStyle, curStyleId, grantGear, heroLookOver, calcEquipStats, createEquipRuntime } from "./equip.js";
import { buildOpenTalk, injectNpcOps, openWorldSpots } from "./open-world.js";
import { createPanels } from "./panels.js";
import { createDevTools } from "./dev-panel.js";
import { disposeRig, rigStats, loadRigTemplate } from "./rig3d.js";
import { ARMOR_SETS, ALL_ARMOR, armorEffects, setProgress, isSetFull, fullSetColor } from "./armor-sets.js";
import { spiritLocked } from "./special-weapons.js";

import { owns, rnd, angDiff, finite, clamp, resetPlayer, stepPlayer, clearCombo, finishCombo, nextAttack } from "./runtime.js";
const gfx = new Gfx(document.getElementById("gl"));
gfx.scene.background = new THREE.Color(0xbfd3e6);
let mapId = "town", W = enterMap("town", gfx.scene);
const fx = new Fx(gfx.scene, groundH);
const input = new Input();
const ui = new UI(gfx, input);
document.getElementById("load").remove();
// 对话头像：按说话人名字找到人物外观（主角同步当前服装外观），优先高清透明立绘，其余用 3D 模型渲染
const LOOK_BY_NAME = {
  "沈墨": "sm", "黑鳞附体·沈墨": "sm", "厉坤": "boss", "劫修首领·厉坤": "boss",
  "地窖酒剑仙": "lzw", "酒剑仙": "lzw", "酒剑仙·陆醉翁": "lzw", "无归": "lzw",
  "直钩钓叟": "dsou", "蓬莱岛主·沧海真人": "chzr",
  "韩崇": "hc", "叛宗魔长老 · 韩崇": "hc", "叛宗魔长老·韩崇": "hc",
  "执念阵师 · 沈砚秋": "syq", "守火人 · 炉婆婆": "lpp",
  "祝绯烟": "zfy", "血煞渊圣女 · 祝绯烟": "zfy", "血煞渊圣女·祝绯烟": "zfy",
  "厉沧": "licang", "屠阵魔将 · 厉沧": "licang", "屠阵魔将·厉沧": "licang",
  "血影魔君": "blood_lord", "魔渊之主 · 血影魔君": "blood_lord", "魔渊之主·血影魔君": "blood_lord"
};
for (const id in NPCS) LOOK_BY_NAME[NPCS[id].n] = NPCS[id].look;
LOOK_BY_NAME["守祠人"] = "scr";
ui.portraitFor = (who) => { const k = LOOK_BY_NAME[who] || (who === P.name ? heroKind : null); return k ? portrait(gfx.renderer, k) : null; };

/* ---------- 存档 ---------- */
let S = null;
let saveT = 0;
let saveFailed = false;
function save() {
  if (!S || P.dead || traveling || mode !== "play") return;
  const ok = persist(S,P,mapId,mapId === "abyss" ? DG.ret() : null);
  if (!ok && !saveFailed) ui.toast("本机存档未写入，请检查可用空间");
  saveFailed = !ok; return ok;
}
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
  if (over) mountCityGear(hero,over);
  // v2.0 M5：齐套觉醒全身共鸣色 + 战靴落地足迹
  hero.setGlow = S ? fullSetColor(S, EQUIP) : null;
  hero.onFootstep = (x, y, z) => { fx.dust(x, y + 0.02, z, 2); if (hero.setGlow) fx.sparkle(x, y + 0.06, z, hero.setGlow, 3); };
  addSilhouette(hero, 0x9fd8ff, 1); gfx.scene.add(hero.root);
  if (old) { hero.root.position.copy(old.root.position); hero.root.rotation.y = old.root.rotation.y; hero.root.visible = old.root.visible; hero.drawn = hero.sheathable ? old.drawn : 1; gfx.scene.remove(old.root); }
  const sid = S ? curStyleId(S) : "sword";
  const tCol = sid === "rod" ? ((S && S.ruyi >= 3) ? 0xffe066 : 0xffaa4c) : sid === "saber" ? 0xff9a4a : sid === "body" ? 0xffe27a : sid === "gourd" ? 0x9ff2ff : 0xdff3ff;
  if (heroTrail) { heroTrail.tipObj = hero.blade; heroTrail.rootObj = hero.weapon; heroTrail.color.set(tCol); }
  else heroTrail = fx.trail(hero.blade, hero.weapon, tCol, 10);
  hero.root.add(flySword); if (old) { disposeRig(old); disposeTree(old.root); } flySword.position.y = -0.02; flySword.visible = P.fly;
  if (faceChanged) ui.setHeroFace(portrait(gfx.renderer, k));
}
setHeroLook("hero");
function applyRealm(full) {
  const r = REALMS[S.realm], eq = calcEquipStats(S), home = G.HOME.stats();
  P.maxHp = Math.round((r.hp + eq.hp + home.hp)*eq.hpMul); P.maxMp = Math.round((r.mp + eq.mp)*eq.mpMul);
  P.atk = Math.round((r.atk + eq.atk + home.atk) * eq.atkMul * (typeof PETS !== "undefined" && PETS.active() ? 1.08 : 1));
  if (full) { P.hp = P.maxHp; P.mp = P.maxMp; }
  P.hp = clamp(finite(P.hp, P.maxHp), 0, P.maxHp); P.mp = clamp(P.mp, 0, P.maxMp); P.shield = clamp(P.shield, 0, P.maxHp);
}
function onEquipChange() {
  ensureEquip(S);
  if (P.weaponId !== S.eq.w || (S.eq.w === "w_ruyi" && P.weaponStage !== S.ruyi)) {
    EQ.reset(); fx.cancelAttacks();
    P.weaponId = S.eq.w; P.weaponStage = S.ruyi;
    interruptAttack(); P.castT = 0;
  }
  setHeroLook(heroKind, true); applyRealm(false); refreshHud(); save(); }

/* ---------- 地图上的东西：人物、采集物、宝箱、路牌。每张图首次进入时创建并挂进该图的组，之后随组显隐 ---------- */
const npcs = [], herbs = [], chests = [];
const perMap = {};
function populate(id) {
  if (perMap[id]) return perMap[id];
  const G = MAPS[id].W.group, M = { npcs: [], herbs: [], chests: [], signs: [] };
  for (const nid in NPCS) {
    const d = NPCS[nid]; if ((d.map || "town") !== id) continue;
    const a = makeHumanoid(d.look,d.over);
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
// 同一帧可能从命中、死亡、换房或调试跳档中断；清理操作必须可重入。
let deathTimer, transition = 0, combatEpoch = 0, breaking = false;
function defer(fn, ms = 0) {
  const epoch = combatEpoch;
  setTimeout(() => { if (epoch === combatEpoch && !G.busy()) fn(); }, ms);
}
function resetCombat(full = false) {
  combatEpoch++; G.CUT?.reset(); G.ZW?.reset();
  clearTimeout(deathTimer);
  resetPlayer(P, full); EQ.reset(full); MA.reset(full); fx.reset(); AI.hazards.length = 0;
  flySword.visible = false; hero.flash = 0; gfx.shake = G.hitStopT = 0;
  speaker = null; barkWait = rnd(14, 22);
  breaking = false; useT = 0; guide.visible = false;
  ui.clearCombat(); input.reset();
  PETS.despawn(); COMP.despawn();
}
function switchMap(id) {
  if (id !== "abyss" && DG.active()) DG.cancel();
  if (ui.dlgOpen) ui.closeTalk(true);
  talkNpc = null;
  if (duel) endDuel(false, "away");
  C3.reset(); C4.reset(); G.ext.reset(); resetCombat();
  if (P.dead) { P.dead = false; P.hp = Math.max(1, P.hp); }

  if (perMap[mapId]) { for (const n of perMap[mapId].npcs) n.label.on = false; for (const l of perMap[mapId].signs) l.on = false; }
  mapId = owns(MAPS, id) ? id : "town";
  W = enterMap(mapId, gfx.scene, old => {
    const m = perMap[old]; if (!m) return;
    for (const n of m.npcs) ui.removeLabel(n.label);
    for (const l of m.signs) ui.removeLabel(l);
    delete perMap[old];
  });
  const M = populate(mapId);
  npcs.length = 0; npcs.push(...M.npcs); herbs.length = 0; herbs.push(...M.herbs); chests.length = 0; chests.push(...M.chests);
  for (const l of M.signs) l.on = true;
  gfx.scene.background.set(curMap().sky);
  if (S) { if (mapId === "sea") S.flags.seaArrived = 1; for (const c of chests) { c.open = !!S.chest[c.id]; c.g.userData.lid.rotation.x = c.open ? -1.9 : 0; } resetFoes(); checkQuests(); }
  zoneName = "";
}
let traveling = false;
async function travel(id, at) {
  if (traveling || P.dead || breaking) return false;
  const ticket = ++transition; traveling = true;
  try {
    await ui.fade(true);
    if (ticket !== transition) return false;
    switchMap(id);
    const a = landing(curMap(), at, curMap().arrive);
    P.x = a.x; P.z = a.z; P.face = a.face ?? Math.PI; P.y = groundH(P.x, P.z);
    COMP.place(); gfx.target.set(P.x, P.y + 0.9, P.z); refreshHud();
    await ui.fade(false);
    if (ticket !== transition) return false;
    if (mapId !== "abyss") ui.zone(curMap().name);
    return true;
  } finally { if (ticket === transition) { traveling = false; save(); } }
}
const nearAltar = (m) => !!W.altar && Math.hypot(P.x - W.altar.x, P.z - W.altar.z) < W.altar.r + m;

/* ---------- 敌人 ---------- */
const foes = [], respawns = [];
const spawnList = () => SPAWNS[mapId] || [];
const spawnEnv = () => ({ night: S ? timeOf(S.clock).night : 0 });
function spawnFoe(i, at) {
  const [kind, x, z] = at || spawnList()[i], d = FOES[kind];
  const a = d.create ? d.create() : d.marine ? makeMarine(kind) : d.quad ? makeWolf(d.quad) : makeHumanoid(d.model,d.over);
  addSilhouette(a, 0xd0553a); a.root.position.set(x, groundH(x, z), z); gfx.scene.add(a.root);
  const f = { i, kind, d, a, x, z, hx: x, hz: z, face: Math.random() * 6.28, hp: d.hp, mhp: d.hp, state: "idle", t: rnd(0, 2), cd: rnd(0.3, 1.2), hurtT: 0, dead: false, deadT: 0, wanderT: rnd(1, 4), tx: x, tz: z, kb: 0, kbx: 0, kbz: 0, label: null, phase: 1, trail: null, stun: 0 };
  f.label = ui.label("foe" + (d.boss ? " boss" : ""), `${d.elite ? `<span>${d.n}</span>` : ""}<div class="eb"><i style="width:100%"></i></div>`, f, d.quad ? (d.lh || 1.1) : 1.75 * a.scale); f.label.on = false;
  if (a.blade) f.trail = fx.trail(a.blade, a.weapon, d.boss ? 0xff8a5a : 0xffd0b0, 8);
  AI.init?.(f); foes.push(f); return f;
}
function removeFoe(f) {
  f.removed = true; disposeTree(f.a.root); ui.removeLabel(f.label);
  if (f.trail) { disposeTree(f.trail.m); const k = fx.trails.indexOf(f.trail); if (k >= 0) fx.trails.splice(k, 1); }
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
const markNpcs = () => updateMarkers(G);
const questHtml = () => missionLog(G);
const openMenu = tab => { if (!breaking && !P.dead && !traveling && !ui.dlgOpen) showMenu(G,tab); };
function checkQuests() {
  C4.sync(); G.ext.sync(); ensureMovement(S);
  for (const id in QUESTS) { const st = S.q[id]; if (st == null || st === "done") continue; const s = QUESTS[id].steps[st]; if (s.done && s.done(S) && st < QUESTS[id].steps.length - 1) { S.q[id] = st + 1; sfx.quest(); ui.toast("任务更新 · " + QUESTS[id].n); } }
  ui.setQuest(questHtml()); markNpcs();
}
/* 主线指引：贴地的弧光与朝 +Z 的小箭头，整组绕脚心转向。 */
const guide = new THREE.Group();
const pointer = new THREE.Shape();
pointer.moveTo(-.135, -.63);
pointer.lineTo(0, -.85);
pointer.lineTo(.135, -.63);
pointer.lineTo(0, -.68);
pointer.closePath();
const guideTip = new THREE.Mesh(new THREE.ShapeGeometry(pointer), glowMat(0xffdb77, .68));
const guideArc = new THREE.Mesh(new THREE.RingGeometry(.605, .627, 32, 1, -2.62, 2.1), glowMat(0xffce66, .42));
for (const mark of [guideTip, guideArc]) {
  mark.rotation.x = -Math.PI / 2;
  mark.layers.set(LAYER_FX);
  guide.add(mark);
}
guide.visible = false;
gfx.scene.add(guide);
function updateGuide(T) {
  const t = mode === "play" && !ui.dlgOpen && !P.dead ? mainTarget(S,mapId) : null;
  if (t && t.map !== mapId) { const p = (W.portals || []).find((o) => o.to === t.map); if (p) { t.at = [p.x, p.z]; t.map = mapId; } }      // 目标在别的图：先指向通往那张图的路口
  const ok = t && t.map === mapId && Math.hypot(t.at[0] - P.x, t.at[1] - P.z) > 4.5;
  guide.visible = !!ok; if (!ok) return;
  guide.position.set(P.x, groundH(P.x, P.z) + .035, P.z);
  guide.rotation.y = Math.atan2(t.at[0] - P.x, t.at[1] - P.z);
  // 远侧地面在俯视镜头中会投影到脸上。弧线始终绕足，箭头按方位逐渐外移越过头顶。
  const behind = Math.max(0, -Math.cos(guide.rotation.y - CAM_YAW));
  guideTip.position.z = 1.65 * behind ** 3;
  guideArc.material.opacity = .36 - .18 * behind;
  guideTip.material.opacity = .62 + .14 * Math.sin(T * 4);
}

/* ---------- 剧情接口（对话脚本里的 A.xxx） ---------- */
const API = {
  chapterTalk: id => C3.talk(id),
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
  fav(id, n) { S.fav[id] = clamp((S.fav[id] || 0) + relationGain(S,id,n), -20, 200); },
  heal(k = 1) { P.hp = Math.min(P.maxHp, P.hp + P.maxHp * k); P.mp = Math.min(P.maxMp, P.mp + P.maxMp * k); sfx.heal(); fx.sparkle(P.x, P.y + 0.9, P.z, 0x8be0a8, 10); refreshHud(); },
  say(who, lines, ops) { defer(() => ui.talk(who, lines, ops, endTalk), 0); },
  // —— 第二章 ——
  bag(id, n) { bagAdd(S, id, n); if (n > 0) ui.toast(`${ITEMS[id].n} +${n}`); checkQuests(); },
  contrib(n) { const sc = sectInit(S); sc.st += n; sc.sc += n; ui.toast("宗门贡献 +" + n); checkQuests(); },
  joinSect() { const sc = sectInit(S); sc.joined = 1; sc.rank = Math.max(sc.rank, 1); sc.st += 30; sc.sc += 30; sc.payDay = today(); ui.zone("拜入青云", "外门弟子 · 宗门贡献 +30"); checkQuests(); },
  rank(r) { const sc = sectInit(S); sc.rank = Math.max(sc.rank, r); ui.zone("晋升 · " + RANKS[sc.rank].n, `坊市 ${Math.round(RANKS[sc.rank].disc * 100)} 折 · 宗内修炼 +${Math.round(RANKS[sc.rank].bonus * 100)}%`); },
  rankName() { return rankOf(S).n; },
  openPets() { defer(() => PETS.buyPanel(), 0); },
  rel(id) { return relOf(S, id); },
  setStage(id, k) { relOf(S, id).stage = k; ui.zone(`情缘 · ${STAGES[k]}`, NPCS[id].n); sfx.quest(); },
  daolv(id) { if (!S.dust.partners.includes(id)) S.dust.partners.push(id); S.flags.daolv = id; ui.toast("结为道侣 · 修炼 +10% · 同游时可施展合修技"); },
  setLook(k) { if (k === "hero_sect") grantGear(S, "a_sect_robe", true); setHeroLook(k, true); applyRealm(false); refreshHud(); ui.toast("换上了青云道袍"); },
  duel(re) { startDuel(re); },
  openBoard() { defer(() => PANELS.openBoard(), 0); }, openTreasury() { defer(() => PANELS.openTreasury(), 0); }, openAlchemy() { defer(() => PANELS.openAlchemy(), 0); },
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
  G.RD.meet(n.d.relId || n.id);
  const fn = OPEN_TALK[n.id] || TALK[n.id];
  const r = G.C5.talk(n.id) || C4.talk(n.id) || fn(S, API); talkNpc = n; sfx.open();
  n.face = Math.atan2(P.x - n.x, P.z - n.z); P.face = Math.atan2(n.x - P.x, n.z - P.z);
  let ops = r.ops;
  if (!r.end && !r.story && !OPEN_TALK[n.id]) ops = injectNpcOps(n.id, S, API, G, ops);
  if (!r.story && ops && ops.length) {
    const own = ops.find((o) => o[0] === "闲聊两句" || o[0] === "叙旧");
    const rest = ops.filter((o) => o !== own);
    const extra = [["叙话闲聊", () => doChat(n, own && own[1])]];
    if (giftables().length) extra.push(["赠礼", () => defer(() => openGift(n), 0)]);
    ops = [...extra, ...COMP.talkOps(n), ...G.RD.talkOps(n), ...rest];
  }
  // 分身的剧情对话若本就允许告辞，保留同游入口；强制抉择仍只有原剧情选项。
  if (r.story && !r.end && n.d.relId && ops?.length && ops[ops.length-1][1]==null)
    ops=[...ops.slice(0,-1),...COMP.talkOps(n),ops[ops.length-1]];
  ops=G.ZW.dialog(n,r,ops);
  if (ops && (r.chapter5 || r.chapter4 || mapId === "penglai" || mapId === "sea")) {
    ops = ops.map(([label,fn]) => [label,fn && (() => { talkNpc = null; fn(); save(); })]);
  }
  ui.talk(r.who, r.lines, ops, () => { if (r.end) r.end(); endTalk(); });
}
const CHAT_LINES = { 敌视: "（对方冷着脸，根本不想搭理你）", 陌生: "（对方客气地点点头，寒暄了两句天气）", 相识: "（你们聊起近来山上山下的闲事，倒也投机）", 友善: "（说起最近的见闻，对方的话明显多了起来）", 信任: "（对方把压在心底的事说给你听，末了还叮嘱你保重）", 莫逆: "（无需多言，相视一笑，便知彼此心意）" };
function doChat(n, own) {
  const d = n.d, g = chat(S, (n.d.relId || n.id), today(), d.romance);
  if (!g) { API.say(d.n, ["（今天已经聊过了。明日再来吧）"]); return; }
  const tier = tierOf(S.fav[(n.d.relId || n.id)] || 0), up = d.romance ? stageCheck(S, (n.d.relId || n.id)) : null;
  if (own) own(); else API.say(d.n, [CHAT_LINES[tier]]);
  ui.toast(`${d.n} 好感 +${g} · ${tier}`);
  if (up) defer(() => { ui.zone(`情缘 · ${up}`, d.n); sfx.quest(); }, 600);
}
const giftables = () => bagList(S).filter(([id]) => !ITEMS[id].quest && id !== "blood_nail" && ["h", "o", "c", "d", "g"].includes(ITEMS[id].cat));
function openGift(n) {
  const d = n.d, list = giftables(), acts = [];
  let body = `<p>赠予 <b>${d.n}</b>（好感 ${S.fav[(n.d.relId || n.id)] || 0} · ${tierOf(S.fav[(n.d.relId || n.id)] || 0)}）。投其所好，事半功倍；同一件东西连着送，心意就淡了。</p>`;
  list.forEach(([id, c], k) => { const it = ITEMS[id]; acts.push(() => giveGift(n, id)); body += `<div class="li">${itemIcon(id)}<div><b>${it.n}</b> ×${c}<br><small>${it.d}</small></div><button class="op" data-i="${k}">送出</button></div>`; });
  ui.openPanel("赠礼", body || "<p>行囊里没有能送的东西。</p>", [["作罢", () => ui.closePanel()]], null, acts);
}
function giveGift(n, id) {
  const d = n.d, r = gift(S, (n.d.relId || n.id), id, today(), d.like, d.romance);
  ui.closePanel();
  if (r.err) { API.say(d.n, [r.err]); return; }
  bagAdd(S, id, -1);
  if ((n.d.relId || n.id) === "qx" && S.flags.master) API.af(Math.ceil(r.gain / 2));
  const up = d.romance ? stageCheck(S, (n.d.relId || n.id)) : null;
  API.say(d.n, [r.liked ? "（眼睛一亮，小心收好）……你怎么知道我正缺这个？" : "（收下了，客气地道了声谢）"]);
  ui.toast(`${d.n} 好感 +${r.gain} · ${tierOf(S.fav[(n.d.relId || n.id)] || 0)}`); if (up) defer(() => ui.zone(`情缘 · ${up}`, d.n), 600);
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
  if (S.realm === 13) S.moveArts.ma_thunder ||= 1;
  applyRealm(true); sfx.level(); fx.levelUp(P.x, P.y, P.z); gfx.shake = 0.35; G.hitStopT = .045;
  ui.zone("突破 · " + REALMS[S.realm].n, "气血灵力尽复");
  if (S.realm === SKILLS.s2.unlock && S.flags.gotS2) ui.toast("《万剑归宗》已可催动");
  checkQuests();
}

/* ---------- 战斗结算 ---------- */
function damageFoe(f, dmg, crit, kx, kz, kb = 3, options = {}) {
  if (!f || f.dead || f.removed || P.dead || !Number.isFinite(dmg) || dmg <= 0) return;
  f.mhp = clamp(finite(f.mhp, f.d.hp), 1, 1e10);
  f.hp = clamp(finite(f.hp, f.mhp), 0, f.mhp);
  kx = finite(kx); kz = finite(kz); kb = clamp(kb, 0, 100);
  const armor = !!(f.d.boss || f.d.elite), heavy = kb >= 4, winding = f.state === "wind";
  if (f.hiddenT > 0) return;
  if (!options.pure) {
    dmg=adjustFoeDamage(S,f,heavy,dmg);
    if (heavy && S.flags.zwWolfDone) f.brk=Math.max(f.brk||0,1.2);
    const armorMul = 1 - .2 * (1 - clamp((options.ignoreDef||0)+(S.flags.zwWolfDone?.15:0),0,1));
    if (f.frostT > 0) dmg *= 1.15;
    if (f.kind === "lava_puppet" && !options.pierce && !(f.brk > 0)) dmg *= armorMul;
    if (f.kind === "sand_corpse" && options.element === "fire") dmg *= 1.25;
    dmg *= (f.brk > 0 ? 1.15 : 1) * (f.soaked > 0 ? 1.12 : 1) * DG.dmgMul();
    if (!options.pierce && f.kind === "crab" && !(f.brk > 0) &&
        Math.abs(angDiff(Math.atan2(P.x - f.x, P.z - f.z), f.face)) < Math.PI / 2) dmg *= armorMul;
    if (f.kind === "tide_avatar" && f.phase === 2 && f.move === "devour" && f.state === "wind" && heavy) {
      f.state = "chase"; f.stun = .7; f.cd = 1.6; ui.toast("破招 · 吞噬中断");
    }
    if (f.shield > 0 && !options.pierce) {
      const absorb = Math.min(f.shield, dmg); f.shield -= absorb; dmg -= absorb;
      if (dmg <= 0) return;
    }
  }
  f.hp = Math.max(0, f.hp - dmg);
  if ((f.kind === "tide_avatar" || f.kind === "hanchong_boss" || f.kind === "blood_lord") && f.phase === 1 && f.hp <= f.mhp / 2) { f.hp = f.mhp / 2; AI.rage(f); }
  f.hurtT = 0.22; f.a.flash = 1; f.kb = kb * (f.d.boss ? 0.25 : f.d.elite ? 0.5 : 1); f.kbx = kx; f.kbz = kz;
  if (!armor) f.stun = Math.max(f.stun, heavy ? 0.32 : 0.07);
  if (f.state === "idle" || (f.state === "return" && Math.hypot(f.x - f.hx, f.z - f.hz) < 10)) f.state = "chase";
  if (!armor && heavy && f.state === "wind") { f.state = "chase"; f.cd = 0.6; ui.float("破招", { x: f.x, y: f.a.root.position.y + 1.9, z: f.z }, "info"); }
  const y = f.a.root.position.y + (f.d.quad ? 0.5 * f.a.scale : 0.95);
  fx.hit(f.x, y, f.z, crit); fx.blood(f.x, y, f.z, f.d.quad ? 0x8a2a22 : f.d.model === "puppet" || f.d.model === "ironpuppet" ? 0x9a6a3e : f.d.model === "shadow" ? 0x6a3a9a : 0xa82a22);
  ui.float(String(Math.round(dmg)), { x: f.x, y: y + 0.7, z: f.z }, crit ? "crit" : "");
  // 同帧群攻只取最强的一次，不叠加时长。兼容器灵旧 hitStop 提示与同心合击。
  // U 槽或神兵 E 在施法期内命中；非必杀的冷却中技能不放大普通攻击。
  const ultimate = options.ultimate || options.bond || (P.atkI < 0 && P.castT > 0 && (
    (P.cd3 > 0 && recentCast(P.cd3, EQ.uCd())) ||
    (P.cd2 > 0 && (curStyle(S).special || S.eq.w === "w_ruyi") && recentCast(P.cd2, EQ.eCd()))));
  const finish = !f.hp || ultimate || (winding && f.state !== "wind");
  G.hitStopT = Math.max(G.hitStopT, finish ? 0.045 : crit || heavy || options.hitStop ? 0.028 : 0);
  f.a.hitFlash = 0.08;
  sfx.hit(crit,P.weaponId); gfx.shake = Math.max(gfx.shake, crit ? 0.22 : 0.1);
  f.label.e.querySelector(".eb i").style.width = Math.max(0, f.hp / f.mhp * 100) + "%";
  if (f.duel) { if (f.hp <= f.mhp * 0.12) endDuel(true); else if (duel) ui.boss(f.d.n, f.hp / f.mhp); return; }
  if (f.hp <= 0) killFoe(f);
}
function recentCast(left, total) { return left <= total && total - left < .7; }
function killFoe(f) {
  if (f.dead || f.removed || f.duel) return;
  f.dead = true; f.deadT = 0; f.state = "dead"; f.label.on = false; if (f.trail) f.trail.on = false; sfx.die();
  awardKill(G,f);
  C3.onKill(f); C4.onKill(f); G.ext.onKill(f);
  if (f.d.boss) { G.hitStopT = .045; gfx.shake = 0.6; fx.levelUp(f.x, f.a.root.position.y, f.z); sfx.boom(); if (f.d.slain) ui.zone(...f.d.slain); ui.boss(null); for (const o of foes) if (o.summoned && !o.dead) killFoe(o); }
  if (f.d.respawn && f.i >= 0) respawns.push({ i: f.i, t: f.d.respawn });
  else if (f.i >= 0 && spawnList()[f.i] && spawnList()[f.i][3]) killedCond.add(f.i);
  checkQuests(); refreshHud(); save();
}
function hurtPlayer(dmg, fromX, fromZ, melee = null, element = null) {
  if (traveling || !Number.isFinite(dmg) || dmg <= 0) return;
  fromX = finite(fromX, P.x); fromZ = finite(fromZ, P.z);
  P.shield = clamp(P.shield, 0, P.maxHp); P.hp = clamp(finite(P.hp, P.maxHp), 0, P.maxHp);
  if (!P.dead && EQ.special.guard(dmg, melee)) return;
  if (DEV.isGod()) { ui.float("无敌", { x: P.x, y: P.y + 1.8, z: P.z }, "info"); return; }
  if (P.dead || P.inv > 0) { if (P.inv > 0 && P.dashT > 0) ui.float("闪", { x: P.x, y: P.y + 1.8, z: P.z }, "info"); return; }
  if (P.fly) setFly(false);
  dmg *= DG.hurtMul() * (fate(S).ji?1.05:1);
  const epoch = combatEpoch;
  dmg = EQ.modifyHurt(dmg, fromX, fromZ, element);
  if (epoch !== combatEpoch || !Number.isFinite(dmg) || dmg <= 0) return;
  if (P.shield > 0) { const a = Math.min(P.shield, dmg); P.shield -= a; dmg -= a; fx.sparkle(P.x, P.y + 1, P.z, 0x9ad8a8, 6); if (dmg <= 0.5) { ui.float("挡", { x: P.x, y: P.y + 1.8, z: P.z }, "info"); P.inv = 0.3; return; } }
  if (duel && P.hp - dmg <= P.maxHp * 0.08) { P.hp = Math.max(1, P.hp - dmg); endDuel(false); return; }
  P.hp -= dmg; P.hurtT = EQ.armored() ? 0 : fate(S).earth ? .18 : .3; P.inv = 0.5; hero.flash = 1; P.medT = 0; P.combat = 4;
  if (P.hurtT > 0) {
    interruptAttack();
    const d = Math.hypot(P.x - fromX, P.z - fromZ) || 1;
    P.vx = (P.x - fromX) / d * 5; P.vz = (P.z - fromZ) / d * 5;
  }
  ui.float("-" + Math.round(dmg), { x: P.x, y: P.y + 1.9, z: P.z }, "hurt"); fx.blood(P.x, P.y + 0.9, P.z); sfx.hurt(); gfx.shake = Math.max(gfx.shake, 0.28); G.hitStopT = Math.max(G.hitStopT, .028);
  if (P.hp <= 0) { ui.closePanel(); P.hp = 0; P.dead = true; P.deadT = 0; G.WAR.reset(); resetCombat(true); sfx.lose(); deathTimer = setTimeout(onDeath, 1700); }
  refreshHud();
}
async function onDeath() {
  if (traveling || !P.dead) return;
  const ticket = ++transition;
  await ui.fade(true);
  if (ticket !== transition || !P.dead) return;
  if (DG.active()) {                                             // 倒在秘境里：带走一半收获，回到入口
    const ret = await DG.onDeath(); if (!ret || ticket !== transition) return; switchMap(ret.map);
    P.dead = false; P.combat = 0; P.x = ret.x; P.z = ret.z; P.face = Math.PI; P.y = groundH(P.x, P.z); applyRealm(true); P.vx = P.vz = 0; COMP.place(); refreshHud(); save();
    gfx.target.set(P.x, groundH(P.x, P.z) + 0.8, P.z); await ui.fade(false); if (ticket !== transition) return;
    ui.talk("旁白", ["（秘境的乱流把你抛了出来。身上的伤不重，收获却丢了一半）"], null, endTalk); return;
  }
  C3.reset(); C4.reset(); G.ext.reset();
  const lost = Math.floor(S.coin * 0.1); S.coin -= lost;
  const sp = curMap().spawn;
  P.dead = false; P.combat = 0; P.x = sp.x; P.z = sp.z; P.face = sp.face; P.y = groundH(P.x, P.z); applyRealm(true); resetCombat(true); COMP.place(); resetFoes(); checkQuests(); refreshHud(); save();
  gfx.target.set(P.x, groundH(P.x, P.z) + 0.8, P.z);
  await ui.fade(false);
  if (ticket !== transition) return;
  wakeDialogue(ui,S,mapId,lost,endTalk);
}

/* ---------- 问剑台切磋：点到为止（气血见底判负、对手打到一成认输），出台算输 ---------- */
let duel = null;
function startDuel(rematch, npcId = "ql") {
  if (duel || G.busy() || C3.defending() || C4.defending() || G.WAR.active()) return;
  const n = npcs.find((m) => m.id === npcId); if (!n) return;
  const cliff = npcId === "ycs_pl";
  resetCombat(); S.duelOn = true; markNpcs();
  const f = spawnFoe(-1, [cliff ? "ycs_spar" : "rival", n.x, n.z]); f.duel = true; f.state = "chase"; f.cd = 1.4; f.face = Math.atan2(P.x - n.x, P.z - n.z);
  duel = { f, rematch, cliff, arena: cliff ? { x:n.x, z:n.z, r:5.5 } : SECT.ARENA };
  ui.zone(cliff ? "听潮崖 · 雷雨论剑" : "问剑台 · 切磋", "点到为止 · 出台者负"); sfx.warn(); ui.boss(f.d.n, 1);
}
function endDuel(win, why) {
  if (!duel) return;
  const { f, cliff } = duel; duel = null; removeFoe(f); resetCombat(); S.duelOn = false;
  P.hp = Math.max(P.hp, P.maxHp * 0.3); refreshHud();
  if (why === "away") { markNpcs(); return; }
  markNpcs(); COMP.place(); sfx.quest();
  if (cliff) return C3.sparResult(win);
  if (win) {
    if (!S.flags.duelWon) {
      S.flags.duelWon = 1; API.contrib(12); API.fav("ql", 5); API.af(8);
      ui.talk("秦烈", ["（他踉跄着退了三步，剑尖点地，脸涨得通红）……我、我认输！", "（台下一片哗然。人群后面，一位白衣老者抚须而立，正看着你）"], null, () => { checkQuests(); endTalk(); });
    } else { API.give({ coin: 30, xp: 60 }); ui.talk("秦烈", ["（他把剑一收）又输了……下个月！下个月我一定赢回来！"], null, endTalk); }
  } else ui.talk("秦烈", [why === "out" ? "（他抱着剑哈哈大笑）下台了？下台就是认输！" : "（他收剑而立，下巴抬得老高）就这？回去再练两年吧。"], null, endTalk);
}

/* ---------- 玩家：六大流派技能与通用五雷咒 ---------- */
const camR = new THREE.Vector2(Math.cos(CAM_YAW), -Math.sin(CAM_YAW)), camF = new THREE.Vector2(-Math.sin(CAM_YAW), -Math.cos(CAM_YAW));
function interruptAttack(dodge = false) {
  if (dodge && P.atkI < 0) return;
  if (dodge) finishCombo(P,curStyle(S),true); else clearCombo(P);
  heroTrail.on = false;
}
function startAttack(i) {
  const st = curStyle(S), a = st.atk[i];
  if (!a || G.busy()) return;
  clearCombo(P); P.atkI = i; P.medT = 0;
  const t = EQ.nearestFoe(st.ranged ? a.range : 3.8); if (t) P.face = Math.atan2(t.x - P.x, t.z - P.z);
  P.vx = Math.sin(P.face) * a.lunge; P.vz = Math.cos(P.face) * a.lunge;
  sfx.swing(i,st.atkStyle || P.weaponId); heroTrail.on = !st.ranged;
}
const castS1 = () => EQ.castQ();
const castS2 = () => EQ.castE();
const castS3 = () => EQ.castU();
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
  if (S.realm < 5 && !DEV.unlocked() && !DEV.isFree()) return ui.toast("需筑基期方能御剑");
  setFly(!P.fly);
}
/* ---------- 交互点 ---------- */
let useT = 0;
function extraSpots() {
  const out = [], p = S.sect && taskProgress(S);
  if (p && p.T.spot && !S.sect.task.done && mapId === "sect") out.push({ x: p.T.spot[0], z: p.T.spot[1], r: 1.8, text: p.T.spot[2], fn: () => { S.sect.task.done = 1; ui.toast("洒扫完毕 · 回任务榜交付"); sfx.pickup(); checkQuests(); } });
  if (mapId === "sect" && S.q.s3 === 0 && !bagCount(S, "tassel")) out.push({ x: 0.9, z: 16.2, r: 1.5, text: "拾取剑穗", fn: () => { API.bag("tassel", 1); sfx.pickup(); } });
  out.push(...G.ext.spots(),...C4.spots(),...openWorldSpots(G));
  return out;
}
const ORE_KINDS = { iron: 1, copper: 1, iceiron: 1 };
function findUse() {
  let best = null, bd = 2.3;
  for (const n of npcs) { if (!n.a.root.visible) continue; const d = Math.hypot(n.x - P.x, n.z - P.z); if (d < bd) { bd = d; best = { t: "npc", n, text: "交谈" }; } }
  for (const h of herbs) { if (!h.g.visible) continue; const d = Math.hypot(h.x - P.x, h.z - P.z); if (d < Math.min(bd, 1.55)) { bd = d; best = { t: "herb", h, text: ORE_KINDS[h.kind] ? "采矿" : "采集" }; } }
  for (const c of chests) { if (c.open) continue; const d = Math.hypot(c.x - P.x, c.z - P.z); if (d < Math.min(bd, 1.7)) { bd = d; best = { t: "chest", c, text: "开箱" }; } }
  for (const s of [...extraSpots(), ...DG.spots()]) { const d = Math.hypot(s.x - P.x, s.z - P.z); if (d < Math.min(bd, s.r)) { bd = d; best = { t: "spot", s, text: s.text }; } }
  if (!best && !G.inDuel()) for (const n of npcs) if (n.withParty && Math.hypot(n.x-P.x,n.z-P.z)<2.1) {
    best={t:"npc",n,text:"同游 · "+n.d.n}; break;
  }
  if (!best && W.altar && Math.hypot(W.altar.x - P.x, W.altar.z - P.z) < 1.6 && P.combat <= 0) best = { t: "altar", text: P.medT > 0 ? "收功" : canBreak() ? "冲击" + REALMS[S.realm].gate : "打坐" };
  if (!best) for (const p of W.portals || []) if (Math.hypot(p.x - P.x, p.z - P.z) < p.r) best = { t: "portal", p, text: p.text };
  return best;
}
function doUse() {
  if (G.busy() || ui.dlgOpen || ui.panelOpen) return;
  const u = findUse(); if (!u) return;
  if (u.t === "npc") return openTalk(u.n);
  if (u.t === "spot") return u.s.fn();
  if (u.t === "herb") {
    const k = u.h.kind, itemId = k === "red" ? "redherb" : ORE_KINDS[k] ? k : "herb", isOre = !!ORE_KINDS[k];
    u.h.g.visible = false; u.h.respawn = k === "iceiron" ? 110 : k === "red" ? 90 : 70;
    const extra = PETS.active() && Math.random()<.5 ? 1 : 0;
    const amount = 1 + extra + (isOre ? 0 : G.BOARD.harvest());
    bagAdd(S,itemId,amount); if (extra) ui.toast("灵兽多寻得一份");
    isOre ? sfx.hit(false) : sfx.pickup();
    isOre ? fx.sparkle(u.h.x, u.h.g.position.y + 0.35, u.h.z, 0xffe29a, 10) : fx.leaves(u.h.x, u.h.g.position.y + 0.3, u.h.z);
    ui.float(`${ITEMS[itemId].n} +${amount}`, { x: u.h.x, y: u.h.g.position.y + 1, z: u.h.z }, "info");
    checkQuests(); return;
  }
  if (u.t === "chest") { const c = u.c; c.open = true; S.chest[c.id] = 1; sfx.open(); sfx.quest(); fx.sparkle(c.x, c.g.position.y + 0.6, c.z, 0xffe9a0, 18); API.give(c.loot); save(); return; }
  if (u.t === "portal") { const p = u.p; if (p.dungeon) { if (P.fly) setFly(false); return DG.enter(p.dungeon); } if (p.needFlag && !S.flags[p.needFlag] && !DEV.unlocked()) { ui.toast(p.deny || "此路暂时不通"); return; } if (P.combat > 0) { ui.toast("脱战之后才能离开"); return; } return travel(p.to, p.at); }
  if (u.t === "altar") { if (P.medT > 0) { P.medT = 0; return; } if (canBreak()) return openBreak(); if (P.fly) setFly(false); P.medT = 0.001; P.vx = P.vz = 0; sfx.cast(); ui.toast(S.realm === 0 ? "你在阵心盘膝坐下，灵气自四面涌来……" : "闭目静修 · 时辰加速流逝，修为缓缓增长"); }
}

/* ---------- 玩家更新 ---------- */
function updatePlayer(dt) {
  if (P.dead) { P.deadT += dt; animateHumanoid(hero, dt, { dead: P.deadT / 0.6 }); return; }
  if (P.hurtT > 0) heroTrail.on = false;
  stepPlayer(P, dt); MA.update(dt);
  if (!Number.isFinite(P.x + P.z + P.y)) {
    const a = curMap().spawn;
    P.x = a.x; P.z = a.z; P.y = groundH(P.x, P.z);
  }
  const busy = ui.dlgOpen || ui.panelOpen || breaking;
  const [ax, ay] = busy ? [0, 0] : input.axis();
  const mag = Math.min(1, Math.hypot(ax, ay));
  let wx = camR.x * ax - camF.x * ay, wz = camR.y * ax - camF.y * ay; const wl = Math.hypot(wx, wz) || 1; wx /= wl; wz /= wl;
  const land = () => { if (P.fly) setFly(false); return !P.fly; };     // 出手前先落地（水面上落不了就不出手）

  const atkArr = EQ.atkData();
  if (!busy) {
    if (input.take("use")) { doUse(); if (G.busy() || ui.dlgOpen || ui.panelOpen) return; }
    if (input.take("fly")) toggleFly();
    if (input.take("pot")) usePotion();
    if (input.take("s1") && land()) castS1();
    if (input.take("s2") && land()) castS2();
    if (input.take("s3") && land()) castS3();
    if (input.take("dash") && land()) MA.cast(mag > .2 ? Math.atan2(wx,wz) : P.face);
    if (input.take("atk") && P.hurtT <= 0 && P.medT <= 0 && land()) {
      if (P.atkI < 0 && P.dashT <= 0) startAttack(nextAttack(P,atkArr.length));
      else if (P.atkI >= 0) P.atkQueued = true;
    }
  }
  // 打坐 / 闭关：回复，时辰加速，修为缓慢增长（宗门职位、灵脉、道侣与法器加成）
  const eq = calcEquipStats(S), mpRegenMul = eq.procs.regen ? 1.4 : 1;
  if (P.medT > 0) meditate(dt,mag,eq,mpRegenMul);
  // 攻击（六大修行路线各自独立段数、骨骼动作与路线被动）
  if (P.atkI >= 0) {
    const a = atkArr[P.atkI] || atkArr[0]; P.atkT += dt * EQ.special.attackRate() * MA.attackRate() * (burning(S,P)?1.18:1);
    if (!P.atkHit && P.atkT >= a.hit) { P.atkHit = true; EQ.onAttackHit(P.atkI); }
    if (P.atkT > a.hit + 0.1) heroTrail.on = false;
    if (P.atkI >= 0 && P.atkT >= a.dur * (P.atkQueued ? 0.78 : 1)) {
      const queued = P.atkQueued;
      finishCombo(P,curStyle(S)); heroTrail.on = false;
      if (queued) startAttack(nextAttack(P,atkArr.length));
    }
  }
  // 移动
  let speed = 0; const maxSp = (P.fly ? 11 : 5.3 * (1 + eq.spd) * EQ.special.speed() * MA.speed()) * DEV.speedMul() * (P.shock > 0 ? .72 : 1);
  if (P.dashT > 0) MA.advance(dt);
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
      if (speed > 0.3) { P.stepT -= dt * speed; if (P.stepT <= 0) { P.stepT = 0.3; sfx.step(); if (!hero.rig?.ready && Math.random() < 0.5) fx.dust(P.x, P.y + 0.05, P.z, 1); } }
    }
  }
  if (P.rootT > 0) P.vx = P.vz = 0;
  const pos = P; resolveMove(pos, P.x + P.vx * dt, P.z + P.vz * dt, 0.34, P.fly);
  for (const n of npcs) { if (!n.a.root.visible) continue; const dx = pos.x - n.x, dz = pos.z - n.z, d = Math.hypot(dx, dz); if (d < 0.7 && d > 1e-3) { pos.x = n.x + dx / d * 0.7; pos.z = n.z + dz / d * 0.7; } }
  if (P.dashT <= 0) for (const f of foes) { if (f.dead) continue; const dx = pos.x - f.x, dz = pos.z - f.z, d = Math.hypot(dx, dz), m = f.d.r + 0.32; if (d < m && d > 1e-3) { pos.x = f.x + dx / d * m; pos.z = f.z + dz / d * m; } }
  const gy = P.fly ? Math.max(groundH(P.x, P.z), -0.38) + 0.7 + Math.sin(T * 2.2) * 0.06 : groundH(P.x, P.z);
  P.y += (gy - P.y) * Math.min(1, dt * (P.fly ? 6 : 18));
  if (P.combat <= 0 && P.medT <= 0) { P.regenT += dt; if (P.regenT > 0.25) { P.regenT = 0; const h0 = P.hp, m0 = P.mp; P.mp = Math.min(P.maxMp, P.mp + P.maxMp * 0.012 * mpRegenMul); P.hp = Math.min(P.maxHp, P.hp + P.maxHp * 0.004 * fate(S).regen); if (h0 !== P.hp || m0 !== P.mp) refreshHud(); } }
  hero.root.position.set(P.x, P.y, P.z); if (!EQ.isSpinning()) hero.root.rotation.y = P.face;
  if (P.fly) { flySword.rotation.z = Math.sin(T * 1.7) * 0.05 - angDiff(Math.atan2(P.vx, P.vz), P.face) * 0.2 * speed; flySword.userData.glow.material.opacity = 0.3 + 0.2 * speed; }
  // 连招缓冲可能刚刚切到下一式；动画与命中共用当前帧表，朝向只写到角色根节点。
  const curAtk = atkArr[P.atkI];
  animateHumanoid(hero, dt, {
    speed, fly: P.fly, armed: !P.fly && (P.combat > 0 || P.castT > 0), superArmor: EQ.armored(),
    attack: curAtk ? {
      i: P.atkI, n: atkArr.length, t: P.atkT / curAtk.dur, hitAt: curAtk.hit / curAtk.dur,
      motion: curAtk.motion || null, weaponId: S.eq.w, styleId: EQ.curStyleId()
    } : null,
    dash: P.dashT > 0 ? 1 - P.dashT / P.dashDur : 0, dashStyle: S.moveSlot, hurt: P.hurtT / 0.3,
    cast: P.castT > 0 ? 1 - P.castT / (P.castT > 0.3 ? 0.7 : 0.3) : 0, sit: P.medT > 0
  });
  hero.root.visible = !(P.inv > 0 && P.dashT <= 0 && P.hurtT <= 0 && Math.floor(performance.now() / 60) % 2 === 0 && P.castT <= 0);
}

/* ---------- 敌人 AI（foe-ai.js） ---------- */
const AI = createFoeAI({
  P, foes, fx, sfx, ui, gfx, hurtPlayer, spawnFoe, removeFoe, get CUT(){return G.CUT;},
  get MA() { return MA; }, get EQ() { return EQ; }, get S() { return S; },
  busy: () => traveling, safe: (m) => !G.WAR?.active() && nearAltar(m), dlgOpen: () => ui.dlgOpen,
  onAggro(f) { if (f.d.quad && f.d.quad !== "rat" && Math.random() < 0.4) sfx.howl(); if (f.d.intro) { sfx.warn(); ui.zone(...f.d.intro); } }
});

try { const o = JSON.parse(localStorage.getItem("jt3d.opt")); if (o) setAudio(o); } catch (_) {}
document.getElementById("btn-menu").addEventListener("click", () => { if (mode === "play" && !ui.dlgOpen) openMenu(0); });
document.getElementById("quest").addEventListener("click", () => { if (mode === "play" && !ui.dlgOpen && !ui.panelOpen) openMenu("任务"); });

/* ---------- 标题 / 开局 ---------- */
let mode = "title", titleT = 0, zoneName = "";
function toTitle() {
  transition++; traveling = false;
  if (S) switchMap("town");
  mode = "title"; ui.hud(false); ui.closePanel(); ui.boss(null); setMood("town"); hero.root.visible = false; guide.visible = false; PETS.despawn(); COMP.despawn();
  const has = !!load();
  ui.title([...(has ? [["继续仙途", () => begin(load())]] : []), [has ? "重新开始" : "踏入仙途", () => { if (has && !confirm("重新开始会覆盖现有进度，确定？")) return; G.ZW.newGame(); }], ["存档管理", () => G.SLOTS.open()], ["⚡ 调试选关直入", () => DEV.openTitlePresets()]]);
  G.UPDATER.title();
}
async function begin(s) {
  const ticket = ++transition;
  clearTimeout(deathTimer); traveling = true; initAudio(); sfx.quest();
  await ui.fade(true);
  if (ticket !== transition) return;
  if (duel) endDuel(false, "away");
  if (DG.active()) DG.cancel();
  ui.closePanel(); resetCombat(true);
  S = migrateSave(s); P.weaponId = S.eq.w; P.weaponStage = S.ruyi;
  setHeroLook(S.sect?.joined ? "hero_sect" : "hero", true);
  switchMap(S.map || "town"); P.x = S.x; P.z = S.z; P.y = groundH(P.x, P.z); P.face = Math.PI; P.xp = S.xp; P.name = S.name; P.dead = false; P.vx = P.vz = 0; P.atkI = -1; P.medT = 0;
  applyRealm(false); P.hp = clamp(S.hp, 1, P.maxHp); P.mp = clamp(S.mp, 0, P.maxMp);
  for (const h of herbs) { h.g.visible = true; h.respawn = 0; }
  COMP.place(); hero.root.visible = true;
  ui.hideTitle(); ui.hud(true); refreshHud(); checkQuests(); mode = "play"; zoneName = "";
  gfx.target.set(P.x, P.y + 0.8, P.z);
  await ui.fade(false);
  if (ticket !== transition) return;
  traveling = false;
  if (S.time < 1) ui.talk("旁白", ["玄黄界，九州环四海。灵潮复苏之年，你孤身来到中州边陲的青云镇。", "行囊里只有一柄旧剑、两枚回春丹，和三十块灵石。", "先去镇子北头的醉仙楼，找掌柜打听打听吧。"], null, endTalk);
}
input.pad.classList.add("hide");

// 闲聊只占一个世界标签。常驻人物、同游者和洞府住客分别使用各自可见的实体。
let barkWait = 0, barkLife = 0, speaker = null;
function audible(a) {
  const p = a.root.position, d = Math.hypot(p.x - P.x, p.z - P.z);
  return a.root.visible && a.root.parent && d >= 2.5 && d <= 9;
}
function updateBarks(dt, calm, night) {
  const idle = calm && !ui.dlgOpen && !ui.panelOpen && !G.busy() && !duel && !G.WAR.active() &&
    !C3.defending() && !C4.defending() && P.combat <= 0 && P.atkI < 0 && P.castT <= 0;
  if (speaker && (!idle || (barkLife -= dt) <= 0 || !audible(speaker))) {
    ui.bark(null); speaker = null;
  }
  if (!idle || (barkWait -= dt) > 0) return;
  const choices = [];
  const offer = (id, a, dy = 1.85 * a.scale, key = id) => {
    const entry = NPC_BARKS[key] || NPC_BARKS[id];
    if (!entry || !audible(a)) return;
    const bond = entry.bond?.length && !G.RD.cold(id) && (G.RD.isPartner(id) || S.fav[id] >= 60);
    const daily = night && entry.night?.length ? entry.night : entry.day;
    const lines = Array.isArray(entry) ? entry : bond ? entry.bond : daily;
    if (lines?.length) choices.push({ a, dy, lines });
  };
  for (const n of npcs) if (n.label.on) offer(n.d.relId || n.id, n.a, n.label.dy + .85, n.id);
  const partner = COMP.entity();
  // 同游者停稳后通常距主角仅一米，允许脱战随行、尚在追赶时闲聊，不改变跟随距离。
  if (partner && partner.id === S.comp && partner.atkI < 0 && !partner.bond) offer(partner.id, partner.a);
  if (W.guests) for (const [id, a] of W.guests) offer(id, a);
  if (!choices.length) { barkWait = 1; return; }
  const { a, dy, lines } = choices[Math.floor(Math.random() * choices.length)];
  speaker = a; barkLife = 3.5; barkWait = rnd(14, 22);
  ui.bark(lines[Math.floor(Math.random() * lines.length)], a.root.position, dy);
}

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
  const frameDt = clamp(dt, 0, 0.25);
  if (G.ziweiOpen || traveling || DG.transitioning()) { input.endFrame(); return; }
  dt = G.CUT.frame(frameDt, draw);
  T += dt;
  for (const f of W.anim) f(T);
  if (mode === "title") {
    titleT += dt; const a = titleT * 0.06;
    gfx.setZoom(0.62); gfx.target.set(Math.sin(a) * 5, 1.5, 1 + Math.cos(a) * 4);
    for (const n of npcs) { n.a.root.rotation.y = n.baseFace; animateHumanoid(n.a, dt, { speed: 0 }); n.label.on = false; }
    applySky(W, gfx, curMap().sky, timeOf(DAY_LEN * 0.3));
    fx.ambient(dt, W, gfx.target.x, gfx.target.z, T); fx.update(dt, gfx.cam);
  } else {
    // 仅扣除动作时间步中与顿帧相交的部分。世界时钟、镜头、界面与音频仍按原步长推进。
    const motionDt = Math.max(0, dt - G.hitStopT);
    G.hitStopT = Math.max(0, G.hitStopT - frameDt); // 必杀特写慢放期间也不延长顿帧
    S.time += dt; S.clock += dt * (P.medT > 0.5 ? 30 : 1);
    const tm = timeOf(S.clock); if (curMap().fixedLight) { gfx.scene.background.set(curMap().sky); gfx.fsMat.uniforms.tint.value.set(1, 1, 1); } else applySky(W, gfx, curMap().sky, tm); fx.applySkyMod(gfx.fsMat.uniforms.tint.value); ui.setClock(`${SEASONS[(tm.day - 1) % 12]} · ${tm.phase}`);
    if (input.take("menu") && !ui.dlgOpen && !breaking && !P.dead) { if (ui.panelOpen) ui.closePanel(); else openMenu(0); }
    if (ui.dlgOpen && (input.take("use") || input.take("atk"))) ui.advance();
    if (motionDt > 0) updatePlayer(motionDt);
    if (traveling || DG.transitioning()) { input.endFrame(); return; }
    if (!P.dead && !traveling && !ui.dlgOpen) {
      for (let i = foes.length - 1; i >= 0 && !P.dead && !ui.dlgOpen; i--) {
        const f = foes[i]; if (!f) continue;
        const flash = f.a.hitFlash;
        if (motionDt > 0) AI.update(f, motionDt);
        // 兼容新旧模型：动画端已消费白闪时不再重复扣时。
        if (flash > 0 && flash === f.a.hitFlash) f.a.hitFlash = Math.max(0, flash - dt);
      }
      if (!P.dead && !ui.dlgOpen && motionDt > 0) AI.updateHazards(motionDt);
      if (!P.dead && !ui.dlgOpen) {
        if (motionDt > 0) EQ.update(motionDt);
        DEV.update();
        if (motionDt > 0) { PETS.update(motionDt); COMP.update(motionDt); }
        C3.update(dt); C4.update(dt); G.ext.update(dt); DG.update(dt); ACH.update(dt);
      }
      for (let i = respawns.length - 1; i >= 0; i--) { const r = respawns[i], sp = spawnList()[r.i]; r.t -= dt; if (r.t <= 0 && sp && Math.hypot(sp[1] - P.x, sp[2] - P.z) > 16) { respawns.splice(i, 1); if (!foes.some((f) => f.i === r.i)) spawnFoe(r.i); } }
      syncT -= dt; if (syncT <= 0) { syncT = 1; syncSpawns(); }
    }
    // 后山结界：顾青禾托付之后，入夜才会变薄可过；第二章通关后常开
    if (W.barrier) { const open = !!S.flags.chapter2 || (!!S.flags.c2gate && tm.night > 0.5); W.barrier.box.off = open; W.barrier.mesh.visible = W.barrier.runes.visible = !open; }
    if (duel && Math.hypot(P.x - duel.arena.x, P.z - duel.arena.z) > duel.arena.r + 2.5) endDuel(false, "out");
    for (const n of npcs) { if (!n.a.root.visible) continue; const near = Math.hypot(P.x - n.x, P.z - n.z) < 4.5; const tf = near || talkNpc === n ? Math.atan2(P.x - n.x, P.z - n.z) : n.baseFace; n.face += angDiff(tf, n.face) * Math.min(1, dt * 5); n.a.root.rotation.y = n.face; animateHumanoid(n.a, dt, { speed: 0, talk: talkNpc === n, speak: talkNpc === n && !!ui._typing && !/^（[^）]*）$/.test(ui._full || "") }); }
    for (const h of herbs) { if (!h.g.visible) { h.respawn -= dt; if (h.respawn <= 0) h.g.visible = true; continue; } const u = h.g.userData; u.bud.rotation.y = T * 2; u.bud.position.y = 0.42 + Math.sin(T * 3 + h.i) * 0.05; u.halo.material.opacity = 0.3 + Math.sin(T * 3 + h.i) * 0.2; }
    for (const c of chests) { const lid = c.g.userData.lid; lid.rotation.x += ((c.open ? -1.9 : 0) - lid.rotation.x) * Math.min(1, dt * 8); }
    // 提示限频；真正按下交互键时仍会即时判定距离与任务进度。
    if (ui.dlgOpen || ui.panelOpen || P.dead) { useT = 0; ui.setUse(null); }
    else if ((useT -= dt) <= 0) { useT = .08; ui.setUse(findUse()?.text || null); }
    ui.setCd("#b-s1", P.cd1 / EQ.qCd()); ui.setCd("#b-s2", P.cd2 / EQ.eCd()); ui.setCd("#b-s3", P.cd3 / EQ.uCd()); updateCombatHud(G); ui.setCd("#b-pot", P.potCd / 1.2);
    // 区域、配乐与剧情触发
    const z = zoneOf(P.x, P.z); if (z !== zoneName) { zoneName = z; ui.zone(z); }
    if (z === "后山剑冢" && S.q.c2m4 === 1 && !S.flags.tombSeen && tm.night > 0.5) { S.flags.tombSeen = 1; ui.talk("旁白", ["（剑冢里插满了残剑，紫黑色的雾贴着地面流淌。断剑碑前站着一个人，背对着你）", "（他身上的外门服已经被血浸透，脖颈上爬满了黑色的鳞片）"], null, () => { checkQuests(); endTalk(); }); }
    const fighting = !P.dead && foes.some((f) => !f.dead && (f.state === "chase" || f.state === "wind" || f.state === "strike")), bossOn = !P.dead && foes.some((f) => !f.dead && (f.d.boss || f.duel) && f.state !== "idle" && f.state !== "return");
    if (fighting) P.combat = Math.max(P.combat, 1.5);
    const calm = curMap().calm.includes(z);
    updateBarks(dt, calm && !bossOn && !fighting, tm.night > .5);
    setMood(bossOn ? "boss" : fighting ? "battle" : calm ? "town" : "wild",mapId,breaking);
    // 镜头（御剑时稍微拉远）
    const lead = P.fly ? 1.8 : 1.1, vs = Math.min(1, Math.hypot(P.vx, P.vz) / 5); followPos.set(P.x + Math.sin(P.face) * lead * vs, P.y + 0.9, P.z + Math.cos(P.face) * lead * vs);
    gfx.target.lerp(followPos, 1 - Math.pow(0.002, dt)); gfx.setZoom(gfx.zoom + ((ui.dlgOpen ? 1.25 : P.medT > 0 ? 1.15 : bossOn ? 0.86 : P.fly ? 0.82 : 1) - gfx.zoom) * Math.min(1, dt * 3));
    updateGuide(T);
    if (!ui.dlgOpen && !P.dead && !traveling && motionDt > 0) { fx.ambient(motionDt, W, P.x, P.z, T); fx.update(motionDt, gfx.cam); }
    saveT += dt; if (saveT > 6) { saveT = 0; save(); }
    // 整帧定格时保留刚按下的动作，下一帧继续处理；开窗时不缓存攻击。
    if (motionDt > 0 || ui.dlgOpen || ui.panelOpen || P.dead) input.endFrame();
  }
  W.sun.target.position.copy(gfx.target); W.sun.position.copy(gfx.target).addScaledVector(W.sunDir, 50);
  gfx.updateCamera(dt); G.CUT.draw(dt,draw); if (draw) { gfx.render(); ui.updateLabels(); G.UPDATER.bootOk(); }
}
addEventListener("pagehide", save); document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });
window.JT_BACK = function () { if(G.ziweiOpen){G.ziweiClose?.();return true;} if (mode !== "play") return false; if (ui.panelOpen) { ui.closePanel(); return true; } if (ui.dlgOpen) { ui.advance(); return true; } openMenu(0); return true; };
window.__jt = { get S() { return S; }, P, foes, npcs, gfx, ui, fx, input, begin, newSave, damageFoe, API, tick, startAttack, castS1, castS2, castS3, flyRibbon, get hero() { return hero; }, openTalk, travel, switchMap, openMenu, startDuel, setFly, AI, TALK, QUESTS, FOES, EQUIP, STYLES, grantGear, onEquipChange, timeOf,
  get mapId() { return mapId; }, get W() { return W; }, paused: false, actors: { makeHumanoid, animateHumanoid, makeWolf, animateWolf, makeHerb, addSilhouette }, THREE, sim(sec, step = 1 / 60) { for (let t = 0; t < sec; t += step) tick(step, false); tick(0.0001, true); } };
/* ---------- 子系统装配：装备与六流派 / 开放剧情 / 面板 / 灵兽 / 同游 / 成就 / 秘境 ---------- */
const G = { input, get S() { return S; }, P, foes, fx, sfx, ui, gfx, API, get hero() { return hero; }, get mapId() { return mapId; }, get W() { return W; }, AI, hitStopT: 0,
  begin, newSave, openMenu, startDuel, setFly, findUse, doUse, isPlay: () => mode === "play", enterDungeon: (id) => { if (P.fly) setFly(false); DG.enter(id); },
  endTalk, grantGear, interruptAttack, defer, resetCombat, get combatEpoch() { return combatEpoch; }, busy: () => traveling || DG.transitioning() || breaking || P.dead,
  groundH, damageFoe, killFoe, spawnFoe, removeFoe, hurtPlayer, gainXp, refreshHud, save, travel, today, checkQuests, onEquipChange,
  inDuel: () => !!duel, refreshNpcs: () => { markNpcs(); if (mapId==="abode") G.HOME.sync(); }, refreshQuest: () => ui.setQuest(questHtml()), onPetChange: () => { applyRealm(false); refreshHud(); }, petChestMul: () => PETS.chestMul() };
const EQ = createEquipRuntime(G), PANELS = createPanels(G), PETS = createPets(G), COMP = createCompanion(G), ACH = createAchieve(G), DG = createDungeon(G), DEV = createDevTools(G);
const C3 = createChapter3(G), C4 = createChapter4(G), MA = createMovement(G);
Object.assign(G, { C4, MA, EQ, PANELS, DEV, PETS, COMP, DG, C3, ACH, npcs, herbs, chests, applyRealm, toTitle, refreshHeroLook: () => setHeroLook(heroKind, true) });
mountExtensions(G);
const trib = createTribulation(G, value => { breaking = value; }, breakthrough);
const { canBreak, openBreak, meditate } = trib;
const OPEN_TALK = buildOpenTalk(G);
Object.assign(window.__jt, { ARMOR: { ARMOR_SETS, ALL_ARMOR, armorEffects, setProgress, isSetFull, spiritLocked }, rigStats, loadRigTemplate, refreshHeroLook: G.refreshHeroLook, curMap, updatePlayer, MA, C4, trib, REALMS, GATES, C3, EQ, PANELS, OPEN_TALK, DEV, openDev: DEV.openDev, openBoard: PANELS.openBoard, openTreasury: PANELS.openTreasury, openAlchemy: PANELS.openAlchemy, PETS, COMP, ACH, DG, G });
switchMap("town");
toTitle();
requestAnimationFrame(frame);
