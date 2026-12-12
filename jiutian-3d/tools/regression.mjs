import { war } from "./regression-war.mjs";
import { story5 } from "./regression-story5.mjs";
import { foes5 } from "./regression-foes5.mjs";
import { gear5 } from "./regression-gear5.mjs";
import { slots } from "./regression-slots.mjs";
import { music } from "./regression-music.mjs";
import { minimap } from "./regression-minimap.mjs";
import { encounterDates } from "./regression-encounter-dates.mjs";
import { events } from "./regression-events.mjs";
import { bounty } from "./regression-bounty.mjs";
import { abode } from "./regression-abode.mjs";
import { bond } from "./regression-bond.mjs";
import { dust } from "./regression-dust.mjs";
// 回归入口：构建后运行 node jiutian-3d/tools/regression.mjs。临时浏览器不读取日常用户数据。
import { story4 } from "./regression-story4.mjs";
import { cities } from "./regression-cities.mjs";
import { linkWindows, movement, artsCombat, gates4 } from "./regression-movement.mjs";
import { gear4 } from "./regression-gear4.mjs";
import { silhouettes, combos, comboHits } from "./regression-combos.mjs";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(root, "dist");
const errors = [];
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2"
};

function findChrome() {
  const list = [
    process.env.CHROME_PATH,
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "/usr/bin/chromium", "/usr/bin/google-chrome",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    path.join(process.env.LOCALAPPDATA || "", "Google\\Chrome\\Application\\chrome.exe")
  ].filter(Boolean);
  const hit = list.find((p) => fs.existsSync(p));
  if (!hit) throw new Error("未找到本机 chrome.exe");
  return hit;
}

function startStaticServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent((req.url || "/").split("?")[0]);
      if (p === "/favicon.ico") { res.writeHead(204); return res.end(); }
      if (p === "/") p = "/index.html";
      const fp = path.join(distDir, p.replace(/^\/+/, ""));
      if (!fp.startsWith(distDir + path.sep) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
        res.writeHead(404); return res.end("not found");
      }
      res.writeHead(200, { "content-type": MIME[path.extname(fp).toLowerCase()] || "application/octet-stream", "cache-control": "no-store" });
      fs.createReadStream(fp).pipe(res);
    });
    srv.listen(0, "127.0.0.1", () => resolve({ srv, port: srv.address().port }));
  });
}

async function waitDevToolsPort(userDataDir, timeoutMs = 15000) {
  const portFile = path.join(userDataDir, "DevToolsActivePort");
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (fs.existsSync(portFile)) {
      const lines = fs.readFileSync(portFile, "utf8").trim().split(/\r?\n/);
      const port = Number(lines[0]);
      if (port > 0) return port;
    }
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error("等待无头 Chrome DevToolsActivePort 超时");
}

function createCDP(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let seq = 0;
    const pending = new Map();
    ws.addEventListener("open", () => {
      resolve({
        send(method, params = {}) {
          const id = ++seq;
          return new Promise((res, rej) => {
            pending.set(id, { res, rej });
            ws.send(JSON.stringify({ id, method, params }));
          });
        },
        close() { ws.close(); }
      });
    });
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.method === "Runtime.exceptionThrown") errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
      if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") errors.push(msg.params.args.map(a => a.value || a.description).join(" "));
      if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error") errors.push(msg.params.entry.text + " " + msg.params.entry.url);
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      }
    });
    ws.addEventListener("error", (e) => reject(e));
  });
}

async function main() {
  const chrome = findChrome();
  const mobile = process.argv.includes("--mobile");
  const { srv, port } = await startStaticServer();
  const tmpProfile = fs.mkdtempSync(path.join(os.tmpdir(), "jt-vfx-chrome-"));
  const proc = spawn(chrome, [
    "--headless=new",
    `--user-data-dir=${tmpProfile}`,
    "--remote-debugging-port=0",
    "--window-size=960,540",
    "--use-gl=angle", "--enable-unsafe-swiftshader",
    "--enable-webgl",
    "--ignore-gpu-blocklist",
    "--no-first-run",
    "--no-default-browser-check",
    "--mute-audio",
    "about:blank"
  ], { stdio: "ignore", windowsHide: true });

  let cdp = null;
  try {
    const dbgPort = await waitDevToolsPort(tmpProfile);
    const targets = await (await fetch(`http://127.0.0.1:${dbgPort}/json/list`)).json();
    const pageTarget = targets.find((t) => t.type === "page") || targets[0];
    cdp = await createCDP(pageTarget.webSocketDebuggerUrl);

    await cdp.send("Log.enable");
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", mobile
      ? { width: 844, height: 390, deviceScaleFactor: 1, mobile: true }
      : { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
    if (mobile) await cdp.send("Emulation.setTouchEmulationEnabled",{ enabled:true, maxTouchPoints:5 });

    const evalJS = async (expr) => {
      const r = await cdp.send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + " " + JSON.stringify(r.exceptionDetails.exception));
      return r.result?.value;
    };

    await cdp.send("Page.navigate", { url: "http://127.0.0.1:" + port + "/index.html" });
    for (let i = 0; i < 120 && !await evalJS("!!window.__jt"); ++i) {
      if (errors.length) throw Error(errors.join("\n"));
      await new Promise(r => setTimeout(r, 200));
    }
    const suites = [foundation, linkWindows, movement, artsCombat, gates4, cities, comboHits, combos, silhouettes, spirits, seaStory, alternate, seaArts, combatAI, stability, gear4, story4, dust, bond, abode, bounty, events, encounterDates, minimap, music, slots, gear5, foes5, story5, war];
    const selected = process.argv.find(s => s.startsWith("--suite="))?.slice(8).split(",");
    if (selected?.some(name => !suites.some(f => f.name === name))) throw Error("未找到指定回归组：" + selected);
    let total = 0;
    for (const suite of suites) {
      if (selected && !selected.includes(suite.name)) continue;
      const report = await evalJS("(" + runner + ")(" + suite + ")");
      if (!report || !report.count) throw Error("无回归结果：" + suite.name);
      total += report.count;
      console.log(suite.name, report.count, "项通过："+report.tail);
      if (errors.length) throw Error(errors.join("\n"));
    }
    await evalJS("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))");
    if (errors.length) throw Error(errors.join("\n"));
    console.log(mobile?"移动视口":"桌面视口", "合计",total,"项通过，控制台错误：", errors.length);
  } finally {
    cdp?.close(); srv.close();
    if (proc.exitCode === null) proc.kill();
    if (path.dirname(tmpProfile) === os.tmpdir() && path.basename(tmpProfile).startsWith("jt-vfx-chrome-")) {
      await fs.promises.rm(tmpProfile, { force: true, recursive: true, maxRetries: 6, retryDelay: 250 });
    }
  }
}

async function runner(suite) {
  const j = window.__jt, { P, G, ui, fx, EQ } = j;
  j.paused = true;
  ui.fade = async () => {};
  const results = [];
  function ok(condition, name) {
    if (!condition) throw Error(name + " · " + j.mapId + " · " + JSON.stringify(j.S?.q));
    results.push(name);
  }
  const tick = seconds => { for (let t = 0; t < seconds; t += 0.05) j.tick(0.05, false); };
  const start = async (extra = {}) => {
    await j.begin(Object.assign(j.newSave(), { time: 12, realm: 9, hp: 999, mp: 999, q: {}, flags: { fly: 1 } }, extra));
    return j.S;
  };
  function wear(id) {
    j.grantGear(j.S, id, true); j.onEquipChange();
    P.mp = P.maxMp; P.cd1 = P.cd2 = P.cd3 = 0;
  }
  const go = (x,z) => Object.assign(P,{ x,z,y:G.groundH(x,z),vx:0,vz:0,face:0,combat:0,fly:false });
  function use(x,z) {
    go(x,z);
    if (!G.findUse()) throw Error("无可用交互：" + j.mapId + " " + x + "," + z);
    return G.doUse();
  }
  function npc(id) {
    const n = j.npcs.find(o => o.id === id && o.a.root.visible);
    if (!n) throw Error("找不到人物 " + id + "：" + j.mapId);
    use(n.x,n.z+.72);
    if (!ui.dlgOpen) throw Error("未开启对话 " + id);
    return ui._lines.join("");
  }
  function read() {
    for (let i=0; i<100 && ui.dlgOpen && (ui._typing || ui._i < ui._lines.length-1); i++) ui.advance();
  }
  function close() {
    if (!ui.dlgOpen) throw Error("预期有待推进的对话");
    read();
    if (ui._ops?.length) throw Error("未处理选项：" + ui._ops.map(o=>o[0]));
    ui.advance();
  }
  function choose(text) {
    read();
    const buttons = [...ui.dlg.querySelectorAll(".ops button")];
    const b = buttons.find(b => b.textContent.includes(text));
    if (!b) throw Error("无选项 " + text + "：" + buttons.map(b=>b.textContent) + " " + ui._lines);
    b.scrollIntoView({ block:"nearest" });
    const rect=b.getBoundingClientRect();
    if (rect.bottom<=0 || rect.top>=innerHeight || rect.right<=0 || rect.left>=innerWidth) throw Error("选项在视口外："+text);
    b.click();
  }
  const foe = kind => j.foes.find(f => !f.dead && f.kind === kind);
  function kill(kind) {
    const f = typeof kind === "string" ? foe(kind) : kind;
    if (!f) throw Error("未生成 " + kind);
    j.damageFoe(f,1e7,false,0,0,0);
  }
  const settle = () => new Promise(r=>setTimeout(r,0));
  await suite({ j, P, G, ui, fx, EQ, tick, start, wear, ok, go, use, npc, close, choose, foe, kill, settle });
  j.tick(0.016, true);
  return { count: results.length, tail: results.slice(-4).join("、") };
}

async function foundation({ j, P, G, ui, fx, EQ, tick, start, wear, ok }) {
  await j.begin({ time: 2, realm: Infinity, map: "missing", q: { m1: 100 }, gear: [null], eq: { w: "a_cloth" }, rel: { ql: null }, flags: null, sect: { rank: 50, task: {} }, hp: NaN, mp: -1, x: Infinity, z: null, gf: { gf_sword_bolt: 99 }, slots: [] });
  ok(P.hp > 0 && P.mp === 0 && j.S.realm === 0 && j.S.gf.gf_sword_bolt === 3 && j.mapId === "town", "损坏存档");
  P.shield = Infinity; P.cd2 = NaN; P.x = NaN; tick(0.1);
  ok(Number.isFinite(P.x + P.hp + P.shield + P.cd2), "坐标、护盾与冷却");
  const f = j.foes[0], hp = f.hp;
  j.damageFoe(f, NaN); G.hurtPlayer(Infinity);
  ok(P.hp > 0 && f.hp === hp, "非法伤害");
  const s = await start({ flags: { bossDead: 1, gotS3: 1, chapter1: 1 }, sect: { joined: 1 } });
  ok(s.gear.includes("w_likun_saber") && s.gf.gf_mage_thunder && s.q.c2m1 === 0, "历史进度补发");
  const cast = (w, id) => { wear(w); EQ.learnGongfa(id); s.slots = { q: id }; j.castS1(); ok(P.cd1 > 0, id); };
  cast("w_wood_saber", "gf_saber_spin");
  ok(EQ.isSpinning(), "旋风开启");
  let stale = false; fx.schedule(0.1, () => { stale = true; });
  j.AI.hazards.push({ t: 0.1 }); P.inv = 3; P.shield = 40;
  await j.travel("sect");
  ok(!EQ.isSpinning() && !P.inv && !P.shield && !fx.timers.length && !j.AI.hazards.length && !fx.meshFx.length, "切图清场");
  tick(0.2); ok(!stale, "不执行旧回调");
  cast("w_zhu_gourd", "gf_gourd_orbit");
  j.startDuel(); const rival = j.foes.find(f => f.duel);
  ok(rival && s.duelOn, "问剑开场");
  j.damageFoe(rival, 1e6);
  ok(!s.duelOn && s.flags.duelWon && !P.inv && !j.foes.includes(rival), "问剑收场");
  ui.closeTalk(true); cast("w_old_sword", "gf_sword_frost");
  await j.DG.enter("puppet");
  ok(j.DG.active() && j.mapId === "abyss", "秘境进入");
  for (const f of [...j.foes]) j.damageFoe(f, 1e6);
  tick(0.1); const door = j.DG.spots()[1];
  await Promise.all([door.fn(), door.fn()]);
  ok(j.DG._run().room === 2, "过门防重入");
  await j.DG.spots()[0].fn();
  ok(!j.DG.active() && j.mapId === "sect", "秘境退出");
  await j.travel("sea"); await j.travel("town");
  ok(j.npcs.length > 0 && j.foes.length > 0, "卸载再加载");
  P.hp = 1; P.inv = 0; G.hurtPlayer(20);
  ok(P.dead && !fx.objs.length && !fx.timers.length, "死亡清场");
  await new Promise(resolve => setTimeout(resolve, 1800));
  ok(!P.dead && P.hp === P.maxHp && ui.dlgOpen, "复活");
}

async function spirits({ j, P, G, ui, fx, EQ, tick, start, wear, ok }) {
  const s = await start({ gf: { gf_sword_bolt: 1, gf_sword_frost: 1, gf_mage_thunder: 1, gf_saber_spin: 1, gf_gourd_orbit: 1, gf_mage_ice: 1 },
    slots: { q: "gf_sword_bolt", e: "gf_sword_frost", u: "gf_mage_thunder" } });
  const old = { ...s.slots };
  let f = G.spawnFoe(-1, ["wolf", 0, 4]);
  const place = () => {
    Object.assign(P, { x: 0, z: 2, face: 0, vx: 0, vz: 0, inv: 0, hp: P.maxHp, mp: P.maxMp });
    Object.assign(f, { x: 0, z: 3.45, face: Math.PI, hx: 0, hz: 3.45, kb: 0, stun: 30, state: "chase", hp: 100000, mhp: 100000 });
  };
  for (const [id, key, n, mp1, cd1, mp2, cd2] of [
    ["w_likun_saber","duanyue",2,14,3.4,26,9.2], ["w_qingming","qingming",5,13,3,28,9.5],
    ["w_bihai","bihai",4,16,4.2,32,10.5], ["w_wuya_box","wuya",4,18,5,34,11],
    ["w_longhun_staff","longhun",4,18,4.6,35,11.5], ["w_zhenhai_gauntlet","zhenhai",5,14,4,26,9]
  ]) {
    wear(id); place(); const st = EQ.curStyle();
    ok(j.EQUIP[id].special === key && st.atk.length === n && st.atkStyle === "sb_" + key, key + " 连段表");
    ok(!s.slots.q && !s.slots.e && s.slots.u === old.u, key + " 接管");
    const menu = EQ.gongfaPage(() => {}).body;
    ok(["q","e"].every((k,i) => menu.includes(st[k].n) && document.querySelector("#b-s" + (i+1)).title.includes(st[k].n)), key + " 菜单与技能栏");
    s.slots.u = "gf_sword_bolt"; j.castS3();
    ok(s.slots.u == null && !P.cd3, key + " 禁专器");
    s.slots.u = "gf_mage_thunder"; j.castS3();
    ok(P.cd3 > 0, key + " 通用施放");
    G.resetCombat(true);
    for (let i = 0; i < n; ++i) {
      place(); P.mp -= 20; j.startAttack(i); j.tick(.02, false);
      if (key === "zhenhai" && i === 2) {
        const hp = P.hp; G.hurtPlayer(30, f.x, f.z, f);
        ok(P.hp === hp && f.hp === 99970, "玄武反震");
      }
      tick(key === "wuya" ? 1.45 : 1);
      ok(f.hp < 100000, key + " 第" + (i + 1) + "式");
      if (key === "qingming" && i >= 2) ok(i < 4 ? f.eclipse === 1 : !f.eclipse, "冥蚀挂印与引爆");
      if (key === "bihai" && i === 3) ok(f.tide === 0 && f.wet > 0, "潮涌引爆");
      if (key === "longhun") ok([P.mp > P.maxMp - 20, f.rootT > 0, f.shock > 0, f.wet > 0 && f.shock > 0][i], "水雷被动" + i);
      if (key === "zhenhai" && i === 4) ok(P.shield >= P.maxHp * .12, "海啸护盾");
      if (key === "duanyue" && i === 0) ok(f.brk > 0, "断岳首式碎甲");
    }
    place(); P.cd1 = 0; f.shield = key === "duanyue" ? 100 : 0;
    const m1 = P.mp; j.castS1();
    ok(m1 - P.mp === mp1 && P.cd1 === cd1, key + " Q 资源");
    if (key === "wuya") ok(f.rootT > 0 && f.brk > 0, "天罡锁龙网");
    if (key === "duanyue") ok(!f.shield && P.hp > P.maxHp * .92 && P.hp < P.maxHp, "噬血破盾回血");
    tick(3.6); ok(f.hp < 100000, key + " Q 命中");
    if (key === "qingming") { place(); f.hp = 1; P.cd1 = 0; j.castS1(); ok(f.dead && P.cd1 === 0, "斩杀刷新"); }
    if (f.dead) { G.removeFoe(f); f = G.spawnFoe(-1, ["wolf", 0, 4]); }
    place(); const m2 = P.mp; j.castS2();
    ok(m2 - P.mp === mp2 && P.cd2 === cd2, key + " E 资源");
    if (key === "duanyue") ok(EQ.special.attackRate() === 1.3, "凶煞攻速");
    if (key === "bihai") { ok(EQ.special.speed() > 1, "月域移速"); EQ.onAttackHit(0); }
    tick(3.2); ok(f.hp < 100000, key + " E 命中");
    G.resetCombat(true);
  }
  wear("w_old_sword"); ok(s.slots.q === old.q && s.slots.e === old.e && s.slots.u === old.u, "恢复普通剑预设");
  s.ruyi = 4; wear("w_ruyi"); j.castS1(); tick(.2); ok(P.cd1 > 0 && EQ.curStyleId() === "rod", "如意四阶兼容");
}

async function seaStory({j,P,G,ui,tick,wear,ok,use,npc,close,choose,foe,kill,settle}) {
  const s = j.DEV.buildPreset("ch3_sea");
  s.flags.ayDone = 1; s.q.dk1 = "done";
  s.pets = ["fox","luan","turtle","tiger","leopard","beetle"].map(sp=>({sp,lv:1,stage:0,exp:0}));
  await j.begin(s);
  j.DEV.dev.god = true;
  const F = s.flags, q = s.q;
  ok(q.c3m1 === 1 && F.seaArrived, "海岸到达");
  await use(7,21.2); ok(j.mapId === "sea","未解锁禁止登船");
  ok(npc("scr").includes("海风"),"海神祠对白"); close();
  ok(q.c3m1 === "done" && q.c3m2 === 0, "东海来信");
  await use(-10,21); ok(!foe("scout_blood") && !ui.dlgOpen && !j.DG.active(),"白昼潮高");
  ok(npc("ay_sea").includes("辟雷古钱"),"古钱认人"); choose("迷踪幻影"); close();
  ok(q.sq_ay_sea === 1 && F.aySeaSaved && s.fav.ay === 14,"布雾退敌");
  npc("ay_sea"); choose("静候入夜"); npc("ay_sea"); choose("热姜茶"); close();
  ok(F.aySeaNight === 1 && q.sq_ay_sea === "done" && s.gf.gf_misc_star && s.rel.ay.qy === 15, "惊雷夜姜茶");
  npc("jwy"); choose("立誓"); close();
  ok(F.jwyMet && s.bag.wuya_box_item === 1 && q.sq_jwy === 0,"受托剑匣");
  const hp = s.bonusHp;
  await use(20.5,16.5); tick(6);
  ok(F.seaWaveBody && s.bonusHp === hp+35 && s.gear.includes("w_zhenhai_gauntlet") && s.gf.gf_body_wave,"怒潮礁九浪"); close();
  await use(-10,21); close(); kill("scout_blood");
  ok(F.c3_stele && q.c3m2 === 1 && s.bag.blood_chisel && s.bag.c3_rubbing, "凿阵铁证");
  npc("scr"); close();
  ok(F.penglaiOpen && q.c3m2 === "done" && q.c3m3 === 0, "开启航线");
  await use(7,21.2); j.tick(.01,true);
  ok(j.mapId === "penglai" && j.npcs.length >= 5, "乘舟登岛并渲染");
  const coin=s.coin;
  ok(npc("chzr").includes("护心古镜"),"古镜差分"); close();
  ok(s.coin === coin+180 && s.bag.tide_order && s.fav.ycs === 10 && q.c3m3 === 1,"认亲赠令");
  wear("w_peach_staff"); npc("dsou"); choose("捷径"); close();
  ok(!F.dsouDone && s.fav.dsou === -5,"装睡未授阵");
  npc("dsou"); choose("桃花酿"); choose("钓的是道"); close();
  ok(F.dsouWine && s.bag.wine===2 && q.sq_dsou==="done" && s.gf.gf_mage_turtle && s.gf.gf_mage_tide,"问道授阵");
  npc("lzw_pl"); choose("对饮"); close();
  ok(!s.bag.wine && F.lzwSeaDone && s.gf.gf_gourd_nine,"听潮对饮");
  npc("jxm"); close(); ok(!s.bag.wuya_box_item && q.sq_jwy === 1,"归还剑匣");
  kill("heisha_hunter"); tick(.2); close();
  ok(F.jwyDone && q.sq_jwy === "done" && s.gear.includes("w_wuya_box") && s.gf.gf_saber_tide,"退追魂使");
  npc("ycs_pl"); choose("巡视"); choose("凝神"); close();
  ok(F.c3_cliffFixed && s.fav.ycs === 20 && s.rel.ycs.qy === 6,"勘察副阵旗");
  wear("w_hanyu"); npc("ycs_pl"); choose("雷雨论剑"); kill("ycs_spar"); close();
  ok(!s.duelOn && F.zixiaoDone && s.gf.gf_sword_thunder,"雷雨论剑合璧");
  await use(0,10.5); if (ui.dlgOpen) choose("静候子夜");
  const siren = foe("siren_gen");
  ok(siren.mhp===1160 && siren.pow===.8 && j.COMP.active(),"四象削弱与同伴");
  tick(2.5); ok(siren.hp < siren.mhp,"阵雷并肩迎敌"); kill(siren); tick(.2);
  ok(F.c3_reef === "array" && q.c3m3 === 3 && !j.C3.defending() && !j.COMP.active(),"智守无伤亡"); close();
  npc("ycs_pl"); choose("生死剑友"); close();
  ok(F.c3_bond==="friend" && s.gear.includes("w_bihai"),"剑友赠剑");
  npc("chzr"); close();
  ok(q.c3m3==="done" && q.c3m4 === 0 && s.bag.penglai_token,"领取镇海盟印");
  await use(0,22.8); ok(j.mapId==="sea","蓬莱返程");
  await use(-10,21); ok(j.DG.active() && j.mapId==="abyss","灵礁入渊");
  // 固定抽门随机数，实际逐间战斗、结算、走门，不跳层。
  const random = Math.random;
  try {
    Math.random = () => .18;
    for (let i=0; i<10; i++) {
      const r = j.DG._run();
      ok(r.layer === Math.floor(i/2)+1 && r.room === i%2+1 && j.foes.some(f=>!f.dead),"黑潮房间 " + (i+1));
      for (const f of [...j.foes]) if (!f.dead) kill(f);
      tick(.2);
      const next = j.DG.spots()[1]; await use(next.x,next.z);
    }
  } finally { Math.random = random; }
  const boss = foe("tide_avatar");
  ok(j.DG._run().layer===5 && boss.mhp===2400 && boss.d.atk===66 && boss.phase===1,"第五层鲲影");
  j.damageFoe(boss,1600,false,0,0,0);
  ok(boss.phase===2 && boss.hp===1200 && boss.a.nail.visible,"半血显钉");
  const moves = new Set();
  for(let i=0; i<260 && !(boss.state==="wind" && boss.move==="devour"); i++) {
    tick(.05); moves.add([boss.state,boss.move,boss.phase,boss.sequence].join("/"));
  }
  ok(boss.state==="wind" && boss.move==="devour","吞噬蓄力 " + JSON.stringify([[...moves],boss.x,boss.z,P.x,P.z,boss.cd,G.busy(),ui.dlgOpen]));
  j.damageFoe(boss,20,false,0,0,5); ok(boss.stun>0 && boss.state==="chase","打断吞噬");
  kill(boss); tick(.2); ok(q.c3m4===1 && ui.dlgOpen,"鲲鹏抉择");
  choose("拔钉"); close(); await settle();
  ok(j.mapId==="sea" && !j.DG.active() && s.dg.tide.best===5 && s.dg.clears===1,"秘境结算");
  ok(F.c3_kun==="saved" && s.pets.length===7 && j.PETS.current()?.sp==="kun" && s.gear.includes("w_longhun_staff") && s.bag.blood_nail===1,"拔钉收鲲");
  await use(7,21.2); npc("chzr"); close();
  ok(F.chapter3 && q.c3m4==="done" && s.bag.alliance_letter===1,"第三章通关");
  const total=s.coin; npc("chzr"); choose("告辞"); ok(s.coin===total && s.bag.alliance_letter===1,"不重复发奖");
  ok(["sword_tide","sword_thunder","saber_tide","gourd_nine","mage_tide","mage_turtle","body_wave","misc_star"].every(id=>s.gf["gf_"+id]),"同档学齐八法");
  j.DEV.dev.god = false;
}

async function alternate({j,P,G,ui,tick,ok,go,use,npc,close,choose,foe,kill,settle}) {
  await j.DEV.applyPreset("ch3_sea","望潮镇");
  let s = j.S;
  ok(npc("ay_sea").includes("本姑娘阿萤"),"无古钱初识"); choose("站到她身前");
  ok(j.foes.filter(f=>f.kind==="tianji_enf").length===2,"执律双斥候");
  kill("tianji_enf"); ok(!s.flags.aySeaSaved,"未清敌不结算");
  kill("tianji_enf"); close();
  const savedAy = JSON.stringify(s);
  s.clock=394; npc("ay_sea"); choose("耳朵"); close();
  ok(s.flags.aySeaNight===2 && s.rel.ay.qy===30 && s.fav.ay===38,"守夜护耳");
  const coin=s.coin, pills=s.bag.pojing;
  npc("jwy"); choose("储物袋"); close();
  ok(s.coin===coin+450 && s.bag.pojing===pills+1 && s.flags.jwyRobbed && !s.bag.wuya_box_item,"夺袋恶线");
  go(14,9); tick(.1); ok(foe("heisha_hunter")?.event==="ambush","追魂印伏击"); kill("heisha_hunter");
  npc("scr"); close(); await use(-10,21); close(); kill("scout_blood");
  await use(7,21.2); close(); await use(7,21.2);
  ok(j.mapId==="penglai" && !npc("chzr").includes("护心古镜"),"栈桥交证与普通会面"); close();
  ok(!s.bag.tide_order && s.q.c3m3===1,"不误发认亲礼");
  npc("jxm"); close(); kill("jxm_wrath");
  ok(s.flags.jxmFallen && !s.flags.jwyDone && !s.gear.includes("w_wuya_box"),"季小满复仇");
  npc("ycs_pl"); choose("巡视"); choose("暖玉"); close();
  ok(!s.flags.c3_cliffFixed && s.flags.c3_patrol==="jade" && s.rel.ycs.qy===8,"赠玉未补阵");
  await use(0,10.5);
  ok(foe("siren_gen")?.mhp===1450 && j.C3.defending(),"硬拼统领");
  G.save(); await j.begin(JSON.parse(JSON.stringify(s))); s=j.S;
  ok(!foe("siren_gen") && !j.C3.defending() && s.q.c3m3===1,"重载不残留守阵状态");
  await use(0,10.5); kill("siren_gen"); tick(.2);
  ok(s.flags.c3_reef==="scar" && s.q.c3m3===2 && Math.hypot(P.x+14,P.z+24.5)<1,"负伤转场海眼");
  close(); const springSave=JSON.stringify(s), pot=s.pot;
  choose("双掌"); close();
  ok(s.pot===pot && s.fav.ycs===32 && s.rel.ycs.qy===24 && s.gf.gf_sword_tide && s.q.c3m3===3,"灵力驱寒");
  await j.begin(JSON.parse(springSave)); s=j.S; await use(-14,-24.5); choose("两枚"); close();
  ok(s.pot===pot-2 && s.fav.ycs===26 && s.rel.ycs.qy===16 && s.gf.gf_sword_tide && s.q.c3m3===3,"读档灵丹护法");
  s.fav.ycs=95; s.rel.ycs.qy=52; npc("ycs_pl"); choose("结为道侣"); close();
  ok(s.flags.daolv==="ycs" && s.flags.c3_bond==="daolv" && s.gear.includes("w_bihai"),"道侣赠剑");
  await j.begin(JSON.parse(savedAy)); s=j.S; s.clock=395;
  npc("ay_sea"); choose("打坐修炼"); close();
  ok(!s.flags.aySeaNight && s.fav.ay===24 && s.q.sq_ay_sea==="done" && s.gf.gf_misc_star,"打坐分支");
  await j.DEV.applyPreset("ch3_reef","南岸"); s=j.S;
  ok(j.mapId==="penglai" && s.q.c3m3===1,"护礁跳章");
  npc("ycs_pl"); choose("巡视"); choose("轻佻"); close();
  ok(s.fav.ycs===-5 && s.flags.c3_patrol==="tease","轻佻减好感");
  npc("dsou"); choose("直的"); const askSave=JSON.stringify(s);
  choose("钓的是鱼"); close(); ok(s.bonusHp===30 && s.gf.gf_mage_turtle,"答鱼增气血");
  await j.begin(JSON.parse(askSave)); s=j.S;
  npc("dsou"); choose("钓的是人"); close(); ok(s.bonusCrit===.03 && s.gf.gf_mage_turtle,"读档答人增暴击");
  s.clock=135; await use(0,10.5); choose("静候子夜");
  ok(foe("siren_gen")?.mhp===1160 && !s.flags.c3_cliffFixed,"单修四象阵可守礁");
  await j.DEV.applyPreset("ch3_boss","黑潮决战"); s=j.S;
  ok(j.mapId==="abyss" && j.DG._run().layer===5 && !j.C3.defending(),"决战跳章");
  const boss=foe("tide_avatar");
  kill(boss); ok(!boss.dead && boss.phase===2,"一击不跳阶段");
  kill(boss); tick(.2); G.save(); const beforeChoice=JSON.stringify(s);
  choose("抽髓"); close(); await settle();
  ok(s.flags.c3_kun==="blood" && s.bonusAtk===10 && s.bonusHp===65 && s.bonusCrit===.06 && s.fav.ycs===-20,"真血永久属性");
  ok(!s.pets.some(p=>p.sp==="kun") && s.gear.includes("w_longhun_staff") && s.bag.blood_nail===1,"血线得杖不收鲲");
  await use(7,21.2); npc("chzr"); close(); ok(s.flags.chapter3 && s.q.c3m4==="done","真血结局通关");
  await j.begin(JSON.parse(beforeChoice)); s=j.S; await use(-10,21);
  ok(j.mapId==="sea" && s.q.c3m4===1 && ui.dlgOpen,"断线重回阵眼");
  choose("拔钉"); close(); j.PETS.adoptKun();
  ok(s.pets.filter(p=>p.sp==="kun").length===1 && s.q.c3m4===2 && s.bag.blood_nail===1,"抉择续接与防重领");
}

async function seaArts({ j, P, G, EQ, tick, start, wear, ok, go }) {
  const arts = [
    ["gf_sword_tide","w_old_sword",20,5.2],
    ["gf_sword_thunder","w_old_sword",34,9.8],
    ["gf_saber_tide","w_wood_saber",24,6.4],
    ["gf_gourd_nine","w_zhu_gourd",32,9.6],
    ["gf_mage_tide","w_peach_staff",28,7.6],
    ["gf_mage_turtle","w_old_sword",22,10.5],
    ["gf_body_wave","w_wraps",24,6.8],
    ["gf_misc_star","w_old_sword",16,5.6]
  ];
  const s = await start({gf:Object.fromEntries(arts.map(([id])=>[id,1]))});
  for (const [id,w,mp,cd] of arts) {
    const generic = id==="gf_mage_turtle" || id==="gf_misc_star";
    G.resetCombat(true);
    if (!generic) {
      wear(w==="w_old_sword"?"w_peach_staff":"w_old_sword");
      s.slots={q:null,e:null,u:id}; s._manualEmpty=1;
      j.castS3();
      ok(!s.slots.u && P.cd3===0 && P.mp===P.maxMp,id+" 器法拒绝");
    }
    wear(w); go(0,2);
    const f=G.spawnFoe(-1,["wolf",0,4]);
    Object.assign(f,{stun:60,state:"chase",hp:1e6,mhp:1e6});
    s.slots={q:id,e:null,u:null}; P.hp=P.maxHp*.5;
    const before=P.hp, base=EQ.modifyHurt(100,0,4);
    if (id==="gf_saber_tide") f.shield=1000;
    j.castS1();
    ok(P.cd1===cd && P.maxMp-P.mp===(generic ? mp : Math.round(mp*.85)),id+" 冷却耗灵");
    if (id==="gf_saber_tide") ok(EQ.armored(),"断海刀蓄势霸体");
    if (id==="gf_mage_turtle") {
      for(let i=0;i<4;i++) {
        const old=f.hp, hit=EQ.modifyHurt(100,0,4);
        ok(Math.abs(hit-base*.62)<.001 && (i<3 ? f.hp<old : f.hp===old),"护阵减伤与三次反击 "+i);
      }
      tick(5.8); ok(EQ.modifyHurt(100,0,4)===base,"护阵正常到期");
    } else tick(3.9);
    ok(f.hp<1e6 && Number.isFinite(f.hp+P.hp+P.mp),id+" 生效");
    if (id==="gf_sword_thunder") ok(f.brk>0 && f.shock>0,"剑痕破甲感电");
    if (id==="gf_saber_tide") ok(!f.shield && !EQ.armored(),"刀罡破盾与霸体结束");
    if (id==="gf_mage_tide") ok(f.slowT>0 && f.soaked>0 && f.z>4,"海啸裹挟潮湿易伤");
    if (id==="gf_body_wave") ok(P.hp>=before+.145*P.maxHp,"三拳回血");
    if (id==="gf_misc_star") ok(f.weakT>0,"流光破绽");
    G.removeFoe(f);
  }
  s.flags.art_body=1;
  for (const id of ["gf_body_wave","gf_mage_turtle","gf_misc_star"]) {
    G.resetCombat(true); wear("w_qingming"); s.slots={q:null,e:null,u:id}; j.castS3();
    ok(P.cd3>0 && s.slots.u===id,id+" 神兵通用槽"); tick(.3);
  }
  G.resetCombat(true); go(0,2);
  const crab=G.spawnFoe(-1,["crab",0,4]);
  crab.face=Math.PI; const hp=crab.hp; j.damageFoe(crab,100,false,0,0,0);
  ok(crab.hp===hp-80,"礁蟹正面减伤"); crab.face=0; j.damageFoe(crab,100,false,0,0,0);
  ok(crab.hp===hp-180,"礁蟹背面伤害"); G.removeFoe(crab);
  const eel=G.spawnFoe(-1,["eel",0,4]); Object.assign(eel,{state:"chase",cd:0});
  tick(.9); ok(P.shock>0 && eel.z>4,"海鳗放电后游离");
}

async function stability({j,G,ui,P,fx,ok,go,tick,wear,settle,use,kill,close}) {
  await j.begin({time:9, realm:9, map:"sea", x:0, z:0, flags:{chapter2:1,fly:1}, q:{c3m1:"done"}, comp:"constructor",
    pets:[null,{id:"fox",lv:5,evo:1,xp:25}], pet:"fox", gf:{gf_sword_bolt:1}, _slotKey:{}, slotPresets:[], slots:{u:"?"}});
  ok(j.S.q.c3m2===0 && j.S.q.m1==="done" && j.S.q.c2m4==="done","旧版第三章序章续接");
  ok(j.PETS.current()?.exp===25 && j.PETS.current().stage===1 && !j.COMP.active(),"旧宠物迁移与无效同游");
  j.openMenu("远行"); ok(!ui.panel.textContent.includes("蓬莱仙岛"),"远行未提前放行"); ui.closePanel();
  const s=j.DEV.buildPreset("ch3_reef");
  s.map="sea"; s.q={}; s.pets=[{sp:"kun",lv:10,stage:0,exp:0}]; s.petOn=0;
  s.fav.ycs=60; s.comp="gqh"; s.coin=3000;
  await j.begin(s);
  ok(s.q.c3m3===0 && s.q.c3m2==="done" && s.flags.penglaiOpen,"丢失步数恢复到大殿");
  const button = (rowText, label) => {
    const row=[...ui.panel.querySelectorAll(".body .li")].find(r=>r.textContent.includes(rowText));
    const b=row && [...row.querySelectorAll("button")].find(b=>b.textContent.includes(label));
    if(!b) throw Error("未找到按钮 " + rowText + "/" + label);
    b.click();
  };
  for(const tab of ["状态","装备","功法","任务","行囊","人物","宗门","灵兽","成就","设置","远行"]) {
    j.openMenu(tab); ok(ui.panelOpen && ui.panel.querySelector(".body").textContent.trim().length>2,"菜单 "+tab);
  }
  button("蓬莱仙岛","启程"); await settle();
  ok(j.mapId==="penglai" && !ui.panelOpen,"远行登岛");
  j.openMenu("灵兽"); button("鲲鹏幼崽","进化"); button("鲲鹏幼崽","进化");
  ok(j.PETS.current()?.stage===2 && s.coin===1950,"鲲鹏两次进化"); ui.closePanel();
  s.comp=null; G.resetCombat(true); go(0,10);
  const target=G.spawnFoe(-1,["crab",0,11.3]); target.stun=15; target.hp=target.mhp=1e5;
  P.combat=6; tick(2.3);
  ok(P.shield>0 && target.hp<target.mhp,"鲲鹏出战护主并掀浪"); G.removeFoe(target);
  j.openDev(0); ok(["初抵望潮镇","护礁战","黑潮秘境决战前"].every(t=>ui.panel.textContent.includes(t)),"跳章按钮");
  j.openDev(1);
  for (const id of ["w_likun_saber","w_qingming","w_bihai","w_wuya_box","w_longhun_staff","w_zhenhai_gauntlet"]) {
    button(j.EQUIP[id].n,"试招");
    ok(s.eq.w===id && P.mp===P.maxMp && !P.cd1 && !P.cd2,"调试秒切 "+id);
  }
  j.openDev(2); ok(ui.panel.textContent.includes("钓叟孤礁") && ui.panel.textContent.includes("海眼温泉"),"蓬莱全图瞬移");
  ui.closePanel();
  let late=0, own=0, shared=0, freed=0;
  const mesh = flag => {
    const m = new j.THREE.Mesh(new j.THREE.BoxGeometry(1,1,1), new j.THREE.MeshBasicMaterial());
    m.userData.sharedGeo=flag;
    m.geometry.addEventListener("dispose",()=>{ if(flag)shared++;else own++; });
    m.material.addEventListener("dispose",()=>freed++);
    fx.spawnMesh(m,{life:5,disposeGeo:true}); return m;
  };
  mesh(false); const cached=mesh(true);
  ui.boss("待清理",.75); j.input.pressed.atk=true; j.input.mx=1; j.input.keys.KeyW=true;
  j.API.say("旧世界",["延时对话"]); fx.schedule(.01,()=>late++);
  await j.travel("sea"); await settle(); tick(.15);
  ok(own===1 && shared===0 && freed===2,"独占几何释放及共享几何保留"); cached.geometry.dispose();
  ok(!ui.dlgOpen && late===0 && !j.input.mx && !j.input.keys.KeyW && P.atkI===-1,"撤销延时对话与残留输入");
  ok(document.querySelector("#boss").classList.contains("hide") && !document.querySelector("#boss-n").textContent,"首领条清场");
  const cycles=[];
  for(let i=0;i<3;i++) {
    for(const id of ["town","sect","sea","penglai"]) { await j.travel(id); j.tick(.016,true); }
    const mem=j.gfx.renderer.info.memory;
    cycles.push([mem.geometries,mem.textures,ui.labels.filter(l=>!l.once).length,fx.trails.length]);
  }
  ok(cycles[2].every((v,i)=>v<=cycles[1][i]),"重复切图资源不增长 "+JSON.stringify(cycles));
  const fight=j.DEV.buildPreset("ch3_reef"); await j.begin(fight); await use(0,10.5);
  P.hp=1; P.inv=0; G.hurtPlayer(1e5); tick(.2);
  ok(P.dead && !P.inv && !P.shield && !P.combat && !fx.timers.length && !j.AI.hazards.length,"守阵死亡无残留");
  await new Promise(r=>setTimeout(r,1800)); close();
  ok(!j.C3.defending() && !j.foes.some(f=>f.kind==="siren_gen") && j.npcs.some(n=>n.id==="ycs_pl" && n.a.root.visible),"重生恢复巡阵人物");
  await use(0,10.5); ok(j.C3.defending(),"守阵重试");
  await j.DEV.applyPreset("ch3_boss","秘境");
  P.hp=1; P.inv=0; G.hurtPlayer(1e5); await new Promise(r=>setTimeout(r,1800));
  ok(!P.dead && j.mapId==="sea" && !j.DG.active() && !j.S.flags.c3_kun && j.S.q.c3m4===0,"秘境死亡返场");
  close();
  const old=j.S;
  P.hp=1; P.inv=0; G.hurtPlayer(1e5);
  await j.begin(j.DEV.buildPreset("ch3_reef")); await new Promise(r=>setTimeout(r,1800));
  ok(j.S!==old && !P.dead && j.mapId==="penglai" && !ui.dlgOpen,"旧死亡定时器不影响新档");
  ok(cycles[2][0]>0,"资源计数（几何、纹理、标签、拖尾）"+JSON.stringify(cycles));
}

async function combatAI({j,G,P,fx,EQ,ui,ok,tick,go,wear,use,close,kill,settle}) {
  const s=j.DEV.buildPreset("ch3_reef");
  await j.begin(s);
  function setup(kind,d) {
    G.resetCombat(true);
    for (const f of [...j.foes]) G.removeFoe(f);
    go(0,10); P.hp=P.maxHp;
    const f=G.spawnFoe(-1,[kind,0,10+d]);
    Object.assign(f,{state:"chase",cd:0,face:Math.PI}); return f;
  }
  let f=setup("scout_blood",4);
  tick(.15); const hp=f.hp;
  j.damageFoe(f,99,false,0,0,0);
  ok(!f.a.root.visible && f.hp===hp,"血雾隐身不可选取");
  tick(.85); ok(f.a.root.visible && f.hiddenT<=0 && P.hp<P.maxHp,"血煞闪击");
  f=setup("tianji_enf",5);
  tick(1); ok(P.rootT>0 && f.move==="bind","八卦锁灵");
  tick(2.4); ok(f.sequence>=2 && f.move==="wave","执律飞刃");
  f=setup("heisha_hunter",5);
  tick(.75); ok(f.move==="sickle" && Math.hypot(P.x-f.x,P.z-f.z)<2 && P.hp<P.maxHp,"追魂瞬步镰击");
  f=setup("siren_gen",4);
  tick(.98); ok(f.move==="surf" && P.hp<P.maxHp,"海潮突进");
  tick(3.5); ok(j.foes.filter(o=>o.summoned&&o.kind==="crab").length===2,"统领召礁蟹");
  kill(f); ok(!j.foes.some(o=>o.summoned&&!o.dead),"首领倒下收回召唤物");
  f=setup("tide_avatar",5);
  tick(1.1); ok(P.z>10 && f.move==="vortex","一阶段漩涡牵引");
  for(let i=0;i<100 && f.move!=="tentacle";i++) tick(.05);
  ok(f.move==="tentacle" && f.state==="wind","一阶段触须蓄力");
  j.damageFoe(f,2000,false,0,0,0);
  for(let i=0;i<100 && f.move!=="dive";i++) tick(.05);
  ok(f.state==="wind" && f.move==="dive","二阶段俯冲预警");
  P.hp=P.maxHp;
  for(let i=0;i<160 && !(f.move==="devour" && f.state==="strike");i++) tick(.05);
  ok(f.hp>1200 && P.hp<P.maxHp,"未破招则吞噬回血");
  f=setup("crab",1.5); f.hp=f.mhp=1e6; f.stun=60;
  const seen=[];
  for (const id of ["w_likun_saber","w_qingming","w_bihai","w_wuya_box","w_longhun_staff","w_zhenhai_gauntlet"]) {
    G.resetCombat(true); go(0,10); wear(id);
    const style=EQ.curStyle().atkStyle;
    fx.specialVfx[style]=info=>seen.push([info.look.special,info.action,info.index,info.origin.x]);
    EQ.onAttackHit(0); j.castS1(); j.castS2();
    ok(seen.slice(-3).map(r=>r[1]).join(",")==="attack,q,e" && seen.at(-1)[0]===j.EQUIP[id].special,"美术表现钩子 "+style);
    delete fx.specialVfx[style];
  }
  G.resetCombat(true); wear("w_likun_saber"); go(0,10);
  for(let i=0;i<2;i++) {
    j.startAttack(i); const base=EQ.modifyHurt(100,0,10);
    ok(Math.abs(base-100*(1-.08-(j.EQUIP[s.eq.a].def || 0))*.65)<.01 && EQ.armored(),"断岳两式减伤 "+i);
  }
  G.resetCombat(true); wear("w_bihai"); go(0,10); j.castS2(); tick(.25);
  ok(EQ.special.speed()>1,"月域生效"); go(12,0); ok(EQ.special.speed()===1,"离开月域取消加速");
  G.resetCombat(true); wear("w_wuya_box"); go(0,10);
  for (let i=0;i<4;++i) {
    fx.reset(); EQ.onAttackHit(i);
    const n=fx.objs.length;
    ok(i===3 ? n>=12 && n<=18 : n===[2,6,8][i],"剑匣齐射数 "+i);
  }
  wear("w_qingming"); j.castS2(); const before=f.hp; wear("w_old_sword"); tick(3);
  ok(f.hp===before && !fx.timers.length,"换装取消分身追击");
  await j.travel("sea"); go(-8.6,18.8); await use(-8.6,18.8); await settle();
  ok(s.flags.gotRuyiMat3 && s.bag.ruyi_mat3===1 && ui._lines.join("").includes("定海神珍"),"四阶铁髓台词和拾取"); close();
}

main().catch(e => { console.error(e); process.exitCode = 1; });
