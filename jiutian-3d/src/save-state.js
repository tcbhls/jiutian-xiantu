import { restoreChart } from "./ziwei-save.js";
import { normalizeDev, unlocked } from "./dev-rules.js";
import { readSlot, writeSlot } from "./slot-storage.js";
import { DAY_LEN } from "./daytime.js";
import { REALMS, QUESTS } from "./data.js";
import { RANKS, TASKS } from "./sect.js";
import { MAPS } from "./world.js";
import { SPECIES } from "./pets.js";
import { migrateAbode } from "./abode.js";
import { migrateBounties } from "./bounty-rumors.js";
import { migrateEncounters } from "./world-encounters.js";
import { migrateDust } from "./red-dust.js";
import { migrateChapter5 } from "./data-ch5.js";
import { migrateChapter4 } from "./data-ch4.js";
import { ensureEquip } from "./equip.js";
import { owns, finite, clamp, record } from "./runtime.js";

export function newSave() { return { v: 1, moveArts: { ma_wind: 1 }, moveSlot: "ma_wind", name: "无名子", realm: 0, xp: 0, hp: 100, mp: 40, coin: 30, pot: 2, herb: 0, map: "town", x: 0, z: 2.5, q: { m1: 0 }, flags: {}, fav: {}, count: {}, herbs: {}, chest: {}, time: 0, kills: 0, clock: DAY_LEN * 0.15, bag: {}, rel: {}, af: 0, alc: 0, frg: 0, sect: null, eq: { w: "w_old_sword", head: "h_cloth", a: "a_cloth", legs: "l_cloth", feet: "f_cloth", b: null }, gear: ["w_old_sword", "h_cloth", "a_cloth", "l_cloth", "f_cloth"] }; }

// 不把秘境临时房间、失效地图或水面飞行坐标作为下次出生点。
export function landing(map, at, fallback = map.spawn) {
  const { x, z, face } = at || {}, b = map.bounds;
  if (!Number.isFinite(x) || !Number.isFinite(z) || x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1 || map.blocked(x, z, false)) return fallback;
  return { x, z, face: finite(face, Math.PI) };
}

const number = (v, fallback = 0, max = 1e9) => clamp(finite(typeof v === "string" && v.trim() ? Number(v) : v, fallback), 0, max);
export function migrateSave(input) {
  const S = record(input) ? input : {};
  const fresh = newSave();
  for (const [key, def] of Object.entries(fresh)) {
    if (typeof def === "number") S[key] = ["x", "z"].includes(key) ? finite(S[key], NaN) : number(S[key], def);
    else if (record(def) && !record(S[key])) S[key] = def;
  }
  normalizeDev(S); restoreChart(S);
  S.v = 1; S.duelOn = false;
  S.name = typeof S.name === "string" && S.name ? S.name.slice(0, 32).replace(/[<>]/g, "") : fresh.name;
  S.realm = Math.floor(clamp(S.realm, 0, REALMS.length - 1));
  if (!owns(MAPS, S.map) || S.map === "abyss") S.map = "town";
  if (S.map === "town" && input?.x == null && input?.z == null) { S.x = fresh.x; S.z = fresh.z; }
  const pos = landing(MAPS[S.map], S);
  S.x = pos.x; S.z = pos.z;
  for (const k of ["cuiti", "bonusHp", "bonusAtk", "bonusCrit", "ruyi"]) S[k] = number(S[k]);
  for (const k of ["ach", "achSeen", "dg"]) if (!record(S[k])) S[k] = {};
  S.dg.clears = number(S.dg.clears);
  for (const id of ["tide", "puppet"]) {
    const d = S.dg[id];
    if (!record(d)) delete S.dg[id];
    else { d.best = number(d.best); d.year = finite(d.year, -1); }
  }
  for (const k of ["bag", "count", "fav"]) for (const id in S[k]) {
    S[k][id] = k === "fav" ? clamp(finite(S[k][id]), -999, 999) : number(S[k][id]);
  }
  for (const id in S.rel) {
    const r = S.rel[id];
    if (!record(r)) { delete S.rel[id]; continue; }
    for (const key of ["talks", "giftN", "qy", "stage"]) r[key] = number(r[key]);
    r.stage = Math.floor(Math.min(4, r.stage));
    r.mult = clamp(finite(r.mult, 1), 0.1, 10);
  }
  for (const id in QUESTS) {
    const step = S.q[id];
    if (step != null && step !== "done") S.q[id] = Math.floor(clamp(Number(step), 0, QUESTS[id].steps.length - 1));
  }
  if (S.q.c5m4 === "done") S.flags.chapter5=1;
  if (S.flags.chapter5) S.flags.chapter4=1;
  if (S.flags.chapter4) S.flags.chapter3 = 1;
  repairStory(S);
  migrateChapter4(S); migrateChapter5(S);
  if (S.flags.chapter3) S.flags.fly = 1;
  // 赤炎灵珠也可能来自敲诈秦家；仅在旧档缺少交易记录且排除这条来源时补记熟客资格。
  if (!unlocked(S) && S.flags.ghostBought == null && S.flags.dk2_done !== "extort" &&
      Array.isArray(S.gear) && S.gear.includes("b_fire_orb")) S.flags.ghostBought = 1;
  if (!record(S.sect)) S.sect = null;
  else {
    const sc = S.sect;
    for (const key of ["rank", "st", "sc", "payDay"]) sc[key] = Math.floor(number(sc[key]));
    sc.rank = Math.min(sc.rank, RANKS.length - 1);
    if (!record(sc.task) || !owns(TASKS, sc.task.id)) sc.task = null;
    else sc.task.base = number(sc.task.base);
    if (!Array.isArray(sc.board?.offers) || sc.board.offers.some(id => !owns(TASKS, id))) sc.board = null;
  }
  if (Array.isArray(S.pets)) for (const p of S.pets) if (record(p) && !p.sp && p.id) {
    p.sp = p.id; p.stage = p.evo || 0;
  }
  const active = S.pets?.[S.petOn] || (S.petOn == null && Array.isArray(S.pets) && S.pets.find(p => p?.sp === S.pet));
  delete S.pet;
  S.pets = Array.isArray(S.pets) ? S.pets.filter(p => record(p) && owns(SPECIES, p.sp)) : [];
  for (const p of S.pets) {
    p.lv = Math.floor(clamp(p.lv, 1, 15)); p.stage = Math.floor(clamp(p.stage, 0, 2)); p.exp = number(p.exp ?? p.xp);
  }
  S.petOn = S.pets.indexOf(active);
  migrateDust(S); migrateAbode(S); migrateBounties(S); migrateEncounters(S);
  if ((Array.isArray(S.gear) && S.gear.includes("w_ruyi")) || S.eq.w === "w_ruyi") S.ruyi = Math.max(1, S.ruyi);
  // 旧快照可能只保留完成旗标。恢复已获资格，不重复累计永久数值。
  ensureEquip(S);
  const F = S.flags;
  for (const [earned,id] of [[F.jwyDone,"w_wuya_box"],[F.seaWaveBody,"w_zhenhai_gauntlet"],[F.c3_bond,"w_bihai"],[F.c3_kun,"w_longhun_staff"]]) {
    if (earned && !S.gear.includes(id)) S.gear.push(id);
  }
  if (F.c3_kun === "saved" && !S.pets.some(p => p.sp === "kun")) S.pets.push({sp:"kun",lv:1,stage:0,exp:0});
  for (const [earned,id] of [
    [F.c3_spar || S.q.c3m3 === 3 || S.q.c3m3 === "done","gf_sword_tide"],
    [F.zixiaoDone,"gf_sword_thunder"],[F.jwyDone,"gf_saber_tide"],[F.lzwSeaDone,"gf_gourd_nine"],
    [F.dsouDone,"gf_mage_turtle"],[F.seaWaveBody,"gf_body_wave"],[S.q.sq_ay_sea === "done","gf_misc_star"]
  ]) if (earned) S.gf[id] ||= 1;
  return S;
}

// 只用已提交的跨章旗标或更后的任务恢复缺步，不重放对白、经验或物品掉落。
function repairStory(s) {
  const {flags:f,q,bag}=s;
  const passed = ids => { for (const id of ids) q[id] = "done"; };
  if (f.chapter3 || q.c3m4 === "done") {
    f.chapter3 = 1; q.c3m4 = "done";
  } else if (f.c3_kun) q.c3m4 = 2;
  if (q.c3m4 != null || q.c3m3 === "done" || (!unlocked(s) && bag.penglai_token)) {
    q.c3m3 = "done"; q.c3m4 ??= 0; bag.penglai_token ||= 1;
  } else if (f.c3_reef && !(q.c3m3 >= 2)) {
    q.c3m3 = f.c3_reef === "scar" ? 2 : 3;
  }
  if (q.c3m3 != null || f.penglaiOpen || q.c3m2 === "done") {
    f.penglaiOpen = 1; q.c3m2 = "done"; q.c3m3 ??= 0;
  } else if (f.c3_stele) q.c3m2 = 1;
  if (q.c3m2 != null || q.c3m1 === "done") {
    q.c3m1 = "done"; q.c3m2 ??= 0; f.seaArrived = 1;
  }
  if (f.chapter2 || q.c2m4 === "done" || q.c3m1 != null) {
    f.chapter2 = 1; q.c3m1 ??= 0;
    passed(["c2m1","c2m2","c2m3","c2m4"]);
  }
  if (f.chapter1 || q.m4 === "done" || q.c2m1 != null) {
    f.chapter1 = 1; q.c2m1 ??= 0; passed(["m1","m2","m3","m4"]);
  }
  if (f.aySeaSaved && q.sq_ay_sea == null) q.sq_ay_sea = f.aySeaNight ? "done" : 1;
  if (f.jwyMet && q.sq_jwy == null) q.sq_jwy = f.jwyDone || f.jwyRobbed ? "done" : bag.wuya_box_item ? 0 : 1;
  if (f.dsouAsked && q.sq_dsou == null) q.sq_dsou = f.dsouDone ? "done" : 0;
}

export function load(slot) {
  try {
    const s=JSON.parse(readSlot(slot));
    if (record(s) && (s.v===1 || s.v===0 || s.v==null)) return migrateSave(s);
  } catch {}
  return null;
}

// 秘境内不记录临时地图坐标，只记本次入口。
export function persist(S,P,mapId,ret) {
  const pos = ret || P;
  S.map = ret ? ret.map : mapId;
  S.x = +finite(pos.x, MAPS[S.map].spawn.x).toFixed(2);
  S.z = +finite(pos.z, MAPS[S.map].spawn.z).toFixed(2);
  S.hp = Math.round(clamp(finite(P.hp, P.maxHp), 1, P.maxHp));
  S.mp = Math.round(clamp(P.mp, 0, P.maxMp));
  return writeSlot(undefined,S);
}
