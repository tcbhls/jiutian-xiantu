import { disposeTree } from "./gfx.js";
// 秘境（对照文字版 dungeon.js）：房间链 Roguelite。每层若干房间，清完一间后北边亮起两道门，各通往一种房间、带不同的收益倍率（1.05~1.2）；
// 末层走到底是首领。房间类型：战斗 / 精英 / 宝箱 / 陷阱 / 阵门谜题 / 道心试炼（心魔）/ 残魂（选一项本次增益）/ 首领。
// 收获先记在本次秘境里，离开时结算；倒在秘境里只带走一半。每秘境每年（12 天）首次通关奖励翻倍。
import { FOES } from "./data.js";
import { groundH } from "./world.js";
import { ABYSS } from "./map-abyss.js";
import { makeChest, makeHumanoid, animateHumanoid } from "./actors.js";
import { bagAdd, ITEMS } from "./items.js";

/* 秘境专属敌人 */
Object.assign(FOES, {
  puppetking: { n: "傀儡统领", model: "puppetking", hp: 3200, atk: 34, spd: 3.0, xp: 260, coin: [120, 160], r: 0.7, range: 2.4, wind: 0.65, cd: 1.5, aggro: 30, boss: 1, ai: "likun", leash: 99, ringColor: 0xd8b070, intro: ["傀儡统领", "试炼窟最深处的铁木巨像"], slain: ["傀儡统领崩解", "试炼窟通关"], rage: "傀儡统领符纸燃起 · 攻势加快", drop: [["iron", 2]] },
  xinmo:      { n: "心魔", model: "xinmo", hp: 1200, atk: 26, spd: 4.2, xp: 120, coin: [30, 50], r: 0.45, range: 1.9, wind: 0.48, cd: 1.15, aggro: 30, ai: "duelist", phase2: 0.5, rageTint: 0, leash: 99, waveColor: 0xff8a8a }
});

export const DUNGEONS = {
  puppet: { n: "傀儡试炼窟", layers: 3, rooms: 2, pool: ["puppet", "puppet", "shadow"], elite: "ironpuppet", boss: "puppetking", scale: 0.25, need: (S) => !!(S.sect && S.sect.joined), needText: "青云外门弟子方可入内",
    theme: { sky: 0x1e1812, rim: 0xd8b070, light: 0xffb060 } },
  tide: { n: "幽冥黑潮秘境", layers: 5, rooms: 2, pool: ["crab", "eel", "crab", "eel"], elite: "scout_blood", boss: "tide_avatar", scale: 0.12,
    need: s => !!s.bag.penglai_token && (s.q.c3m4 === 0 || s.q.c3m4 === "done"), needText: "需先守住蓬莱护礁台，向沧海真人领取镇海盟印",
    theme: { sky: 0x0e1020, rim: 0x9a6aff, light: 0x8a6aff } }
};
const TYPES = { fight: "战斗", elite: "精英", chest: "宝箱", trap: "陷阱", puzzle: "阵门", trial: "道心", soul: "残魂", boss: "首领" };
const BUFFS = [["atk", "残魂传剑意：本次秘境攻击 +15%"], ["def", "残魂护体：本次秘境受伤 −15%"], ["regen", "残魂渡气：本次秘境每秒回复 1% 气血"]];

export function createDungeon(G) {
  let run = null, ghost = null, chest = null;
  const S = () => G.S;
  const tpl = () => DUNGEONS[run.tpl];
  function rollType(layer) {
    const r = Math.random();
    if (r < 0.36) return "fight"; if (r < 0.48) return layer >= 2 ? "elite" : "fight"; if (r < 0.62) return "chest";
    if (r < 0.74) return "trap"; if (r < 0.85) return "puzzle"; if (r < 0.93) return "trial"; return "soul";
  }
  async function enter(id) {
    const D = DUNGEONS[id], s = S();
    if (!D || run || G.busy() || G.inDuel()) return;
    if (!D.need(s)) return G.ui.toast(D.needText);
    if (G.P.combat > 0) return G.ui.toast("脱战之后才能进入");
    run = { tpl: id, layer: 1, room: 1, type: null, bon: 1, loot: { coin: 0, xp: 0, items: {} }, buffs: {}, ret: { map: G.mapId, x: G.P.x, z: G.P.z + 1.5, face: 0 }, spawned: false, cleared: false, doors: [] };
    const current = run;
    await G.travel("abyss", { x: ABYSS.START[0], z: ABYSS.START[1], face: Math.PI });
    if (run !== current || G.mapId !== "abyss") return;
    G.W.setTheme(D.theme); G.gfx.scene.background.set(D.theme.sky);
    startRoom("fight", 1);
  }
  function clearRoomObjects() {
    for (const f of [...G.foes]) G.removeFoe(f);
    if (ghost) { disposeTree(ghost.root); ghost = null; } if (chest) { disposeTree(chest.g); chest = null; }
    for (const d of G.W.doors) d.visible = false; for (const p of G.W.pillars) p.material.opacity = 0.25;
    G.resetCombat();
  }
  function spawnScaled(kind, x, z, hpMul = 1) {
    const D = tpl(), f = G.spawnFoe(-1, [kind, x, z]), k = (1 + D.scale * (run.layer - 1)) * hpMul;
    const avatar = kind === "tide_avatar";
    f.hp = f.mhp = Math.round(f.d.hp * (avatar ? 1 : k)); f.pow = avatar ? 1 : 1 + 0.12 * (run.layer - 1); f.state = "chase"; f.cd = 1 + Math.random(); return f;
  }
  function startRoom(type, bon) {
    clearRoomObjects(); G.COMP.place();
    run.type = type; run.bon = bon; run.spawned = false; run.cleared = false; run.doors = [];
    const D = tpl(), L = run.layer, arc = (i, n, r) => { const an = Math.PI + (i - (n - 1) / 2) * 0.7; return [Math.abs(an-Math.PI) < .01 ? 1.35 : Math.sin(an)*r, Math.cos(an)*r]; };
    if (type === "fight" || type === "elite") {
      const n = type === "elite" ? 2 : 3 + Math.floor(L / 2);
      for (let i = 0; i < n; i++) { const [x, z] = arc(i, n, 4.5 + (i % 2) * 1.2); spawnScaled(D.pool[(i + L) % D.pool.length], x, z); }
      if (type === "elite") spawnScaled(D.elite, 0, -2.65, 0.8);
      run.spawned = true;
    } else if (type === "trial") { spawnScaled("xinmo", 0, -2.6); run.spawned = true; G.ui.toast("心魔现形——它用的是你的剑招"); }
    else if (type === "boss") { spawnScaled(D.boss, 0, -2.55, 1); run.spawned = true; }
    else if (type === "chest") { chest = { g: makeChest(), open: false }; chest.g.position.set(0, 0, -2); chest.g.rotation.y = 0; G.W.group.add(chest.g); }
    else if (type === "trap") { run.trapT = 14; run.hzT = 1; G.ui.toast("脚下黑潮涌动——撑过十四息"); }
    else if (type === "puzzle") { run.seq = [0, 1, 2].sort(() => Math.random() - 0.5); run.input = []; run.showT = 0.6; run.showI = 0; G.ui.toast("阵石亮起的次序……记住它"); }
    else if (type === "soul") { ghost = makeHumanoid("shadow"); ghost.root.position.set(0, 0, -2.5); ghost.root.rotation.y = 0; G.W.group.add(ghost.root); }
    G.ui.zone(`${D.n} · 第 ${L} 层`, `${TYPES[type]}${bon > 1 ? ` · 收益 ×${bon.toFixed(2)}` : ""}`);
  }
  function roomCleared() {
    if (run.cleared) return; run.cleared = true;
    const L = run.layer, coin = Math.round((20 + 15 * L) * run.bon * (run.type === "chest" ? 2.2 * G.petChestMul() : 1)), xp = Math.round((30 + 20 * L) * run.bon);
    run.loot.coin += coin; run.loot.xp += xp;
    const it = run.type === "chest" ? (Math.random() < 0.5 ? "peiyuan" : Math.random() < 0.5 ? "jiling" : "core2") : run.type === "puzzle" || run.type === "trial" ? "peiyuan" : null;
    if (it) run.loot.items[it] = (run.loot.items[it] || 0) + 1;
    G.sfx.quest(); G.ui.toast(`房间已清 · 收获 灵石 ${coin} · 修为 ${xp}${it ? ` · ${ITEMS[it].n}` : ""}`);
    if (run.type === "boss") {
      if (run.tpl === "tide" && S().q.c3m4 === 1) {
        const current = run;
        G.C3.kunChoice(() => { if (current === run) finish(true); });
        return;
      }
      return finish(true);
    }
    // 生成两道门
    const D = tpl(), last = run.layer >= D.layers && run.room >= D.rooms;
    if (last) run.doors = [{ type: "boss", bon: 1.2 }];
    else run.doors = [0, 1].map(() => ({ type: rollType(run.layer + (run.room >= D.rooms ? 1 : 0)), bon: 1.05 + Math.round(Math.random() * 3) * 0.05 }));
    G.W.doors.forEach((d, i) => { d.visible = !!run.doors[i]; });
  }
  async function nextRoom(i) {
    const door = run?.doors[i]; if (!door || run.transition || G.busy()) return;
    const current = run; run.transition = true;
    G.resetCombat();
    const D = tpl(); if (door.type === "boss") run.room = D.rooms + 1; else if (run.room >= D.rooms) { run.layer++; run.room = 1; } else run.room++;
    await G.ui.fade(true);
    if (current !== run) return;
    G.P.x = ABYSS.START[0]; G.P.z = ABYSS.START[1]; G.P.face = Math.PI; G.gfx.target.set(G.P.x, 0.9, G.P.z);
    startRoom(door.type, door.bon);
    await G.ui.fade(false);
    if (current === run) run.transition = false;
  }
  async function finish(cleared, died) {
    if (!run || (run.transition && !died)) return;
    const s = S(), D = tpl(), loot = run.loot, year = Math.floor((G.today() - 1) / 12);
    s.dg = s.dg || { clears: 0 }; s.dg[run.tpl] = s.dg[run.tpl] || { year: -1, best: 0 };
    const rec = s.dg[run.tpl]; rec.best = Math.max(rec.best, run.layer);
    let mul = died ? 0.5 : 1, first = false;
    if (cleared) { s.dg.clears++; if (rec.year !== year) { rec.year = year; first = true; mul = 2; } if (run.tpl === "tide") s.flags.tideBoss = 1; }
    const coin = Math.round(loot.coin * mul), xp = Math.round(loot.xp * mul);
    const ret = run.ret, items = loot.items; run = null; clearRoomObjects();
    s.coin += coin; for (const k in items) bagAdd(s, k, died ? Math.floor(items[k] / 2) : items[k]);
    if (cleared && first) bagAdd(s, "pojing", 1);
    if (xp) G.gainXp(xp);
    if (!died && !await G.travel(ret.map, ret)) return;
    if (G.S !== s) return;
    G.ui.toast(`${cleared ? "秘境通关" : died ? "被乱流抛出秘境" : "离开秘境"} · 灵石 +${coin} · 修为 +${xp}${cleared && first ? " · 本年首通奖励翻倍，另得破境丹" : ""}`);
    G.refreshHud(); G.save();
    return ret;
  }
  function update(dt) {
    if (!run || run.transition || G.P.dead || G.mapId !== "abyss") return;
    const P = G.P;
    if (run.buffs.regen && !P.dead) P.hp = Math.min(P.maxHp, P.hp + P.maxHp * 0.01 * dt);
    run.hudT = (run.hudT || 0) - dt; if (run.hudT <= 0) { run.hudT = 0.5; G.refreshQuest(); }
    if (run.spawned && !run.cleared && !G.foes.some((f) => !f.dead)) { roomCleared(); if (!run) return; }
    if (run.type === "trap" && !run.cleared) {
      run.trapT -= dt; run.hzT -= dt;
      if (run.hzT <= 0) { run.hzT = 1.1; for (let i = 0; i < 2; i++) { const an = Math.random() * 6.283, r = i ? Math.random() * 2.5 : 0, x = P.x + Math.cos(an) * r, z = P.z + Math.sin(an) * r; G.fx.abyssTelegraph(x, groundH(x, z), z, 1.6, 0.9); G.AI.hazards.push({ x, z, r: 1.6, t: 0.9, dmg: P.maxHp * 0.12, color: 0x9a6aff, abyss: 1 }); } }
      if (run.trapT <= 0) { roomCleared(); if (!run) return; }
    }
    if (run.type === "puzzle" && !run.cleared && run.showI < 6) {        // 展示两遍次序
      run.showT -= dt; const cur = run.seq[run.showI % 3];
      G.W.pillars.forEach((p, i) => { p.material.opacity = i === cur && run.showT > 0.15 ? 0.95 : 0.25; });
      if (run.showT <= 0) { run.showI++; run.showT = 0.7; if (run.showI === 6) G.ui.toast("依次触动阵石"); }
    }
    if (ghost) animateHumanoid(ghost, dt, { speed: 0 });
  }
  function touchPillar(i) {
    if (run.showI < 6) return;
    run.input.push(i); G.W.pillars[i].material.opacity = 0.95; G.sfx.ui();
    const k = run.input.length - 1;
    if (run.input[k] !== run.seq[k]) { G.hurtPlayer(G.P.maxHp * 0.15, G.W.pillars[i].position.x, G.W.pillars[i].position.z); G.ui.toast("阵石反噬——次序不对，再看一遍"); run.input = []; run.showI = 0; run.showT = 0.8; return; }
    if (run.input.length === 3) { G.ui.toast("阵门洞开"); roomCleared(); }
  }
  function soulPanel() {
    const acts = BUFFS.map(([k, t]) => () => { run.buffs[k] = 1; G.ui.closePanel(); G.ui.toast(t); disposeTree(ghost.root); ghost = null; roomCleared(); });
    G.ui.openPanel("残魂", `<p>一缕残魂飘在石坪中央：「后来者……老夫只剩这点念想，你挑一样带走吧。」</p>` + BUFFS.map(([, t], i) => `<div class="li"><div>${t}</div><button class="op" data-i="${i}">选这个</button></div>`).join(""), [], null, acts);
  }
  /** 交互点：门、出口、阵石、宝箱、残魂 */
  function spots() {
    if (!run || run.transition || G.P.dead || G.mapId !== "abyss") return [];
    if (run.type === "boss" && S().q.c3m4 === 1) return [];
    const out = [{ x: ABYSS.EXIT[0], z: ABYSS.EXIT[1], r: 1.6, text: "离开秘境", fn: () => finish(false) }];
    if (run.cleared) run.doors.forEach((d, i) => { const [x, z] = ABYSS.DOORS[i]; out.push({ x, z, r: 1.6, text: `前往：${TYPES[d.type]}${d.bon > 1 ? " ×" + d.bon.toFixed(2) : ""}`, fn: () => nextRoom(i) }); });
    if (run.type === "puzzle" && !run.cleared) ABYSS.PILLARS.forEach(([x, z], i) => out.push({ x, z, r: 1.3, text: "触动阵石", fn: () => touchPillar(i) }));
    if (chest && !chest.open) out.push({ x: 0, z: -2, r: 1.6, text: "开启宝箱", fn: () => { chest.open = true; chest.g.userData.lid.rotation.x = -1.9; G.sfx.open(); G.fx.sparkle(0, 0.6, -2, 0xffe9a0, 18); roomCleared(); } });
    if (ghost && !run.cleared) out.push({ x: 0, z: -2.5, r: 1.8, text: "与残魂交谈", fn: soulPanel });
    return out;
  }
  function status() {
    if (!run) return "";
    const D = tpl(); return `<div><b>秘境 · ${D.n}</b><br><small>第 ${run.layer}/${D.layers} 层 · ${run.type === "boss" ? "最深处" : `第 ${run.room}/${D.rooms} 间`} · ${TYPES[run.type] || ""}${run.type === "trap" && !run.cleared ? ` · 剩 ${Math.ceil(run.trapT)} 息` : ""}${run.cleared ? " · 已清，北边择门" : ""}<br>本次收获：灵石 ${run.loot.coin} · 修为 ${run.loot.xp}</small></div>`;
  }
  return {
    // 调试台节点同样由正常房间逻辑生成首领，不写入伪通关状态。
    async previewTideBoss() {
      await enter("tide");
      if (G.mapId !== "abyss" || run?.tpl !== "tide") return;
      run.layer = tpl().layers; run.room = tpl().rooms + 1; startRoom("boss",1.2);
    },
    cancel() {
      if (run && G.mapId === "abyss") clearRoomObjects();
      run = null;
    },
    enter, update, spots, status, transitioning: () => !!run?.transition, active: () => !!run, _run: () => run, ret: () => (run ? run.ret : null),
    onDeath: async () => (run ? finish(false, true) : null),
    dmgMul: () => (run && run.buffs.atk ? 1.15 : 1), hurtMul: () => (run && run.buffs.def ? 0.85 : 1)
  };
}
