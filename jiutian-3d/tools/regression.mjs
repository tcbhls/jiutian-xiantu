// 回归入口：构建后运行 node jiutian-3d/tools/regression.mjs。临时浏览器不读取日常用户数据。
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
    const suites = [foundation, comboHits, combos, silhouettes, spirits, seaStory, alternate, seaArts, combatAI, stability];
    let total = 0;
    for (const suite of suites) {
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

async function silhouettes({ j, G, start, wear, ok }) {
  const s = await start(), { gfx, THREE: T } = j, r = gfx.renderer, gl = r.getContext();
  const rt = gfx.rtColor, depth = rt.depthTexture;
  ok(gl.getContextAttributes().stencil && rt.stencilBuffer && depth.format === T.DepthStencilFormat &&
    depth.type === T.UnsignedInt248Type, "画布与离屏 D24S8");
  r.setRenderTarget(rt);
  ok(gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE &&
    gl.getParameter(gl.STENCIL_BITS) === 8, "颜色缓冲完整且模板为八位");
  r.setRenderTarget(null);

  const side = Math.min(128, rt.width, rt.height), auto = r.shadowMap.autoUpdate;
  const before = new Uint8Array(side * side * 4), after = new Uint8Array(before.length);
  function pixels(data) {
    gfx.render();
    r.readRenderTargetPixels(rt, (rt.width - side) >> 1, (rt.height - side) >> 1, side, side, data);
  }
  function diff(proxies) {
    // 只切换剪影，固定动作、光源、镜头与人物。比较原始颜色附件，无需猜测后处理的色值。
    for (const p of proxies) p.visible = false;
    pixels(before);
    for (const p of proxies) p.visible = true;
    pixels(after);
    let count = 0;
    for (let i = 0; i < after.length; i += 4)
      if (before[i] !== after[i] || before[i+1] !== after[i+1] || before[i+2] !== after[i+2]) count++;
    return count;
  }
  function place(x, z) {
    const pos = j.hero.root.position;
    pos.set(x, G.groundH(x, z), z);
    gfx.target.copy(pos); gfx.target.y += .86; gfx.shake = 0; gfx.updateCamera(0);
  }
  const zoom = gfx.zoom;
  let poses = 0, falsePixels = 0, control = 0, wall = 0, tree = 0;
  try {
    gfx.setZoom(2.6);
    r.shadowMap.autoUpdate = false;
    wear("b_taiji_mirror");
    for (const robe of ["a_sect_robe", "a_zixiao_robe"]) {
      wear(robe);
      for (const w of ["w_wuya_box", "w_zhu_gourd", "w_zijin_gourd", "w_likun_saber"]) {
        wear(w);
        const h = j.hero, proxies = [], solids = [];
        h.root.traverse(o => {
          if (!o.isMesh) return;
          if (o.userData.isSilhouette) proxies.push(o);
          else for (const m of [].concat(o.material)) if (!m.transparent && m.depthWrite) solids.push(m);
        });
        ok(s.eq.w === w && s.eq.a === robe && !!h.relic && (robe !== "a_zixiao_robe" || h.cape) &&
          (w === "w_wuya_box" ? h.swordBoxObj : w === "w_likun_saber" ? h.sheath : h.gourd), "实装背饰 " + robe + w);
        ok(solids.length > 8 && solids.every(m => m.stencilWrite && m.stencilFunc === T.AlwaysStencilFunc &&
          m.stencilRef === 1 && m.stencilZPass === T.ReplaceStencilOp), "全部实体归属主角 " + w);
        ok(proxies.length > 0 && proxies.every(({material:m}) => m.stencilWrite && m.stencilRef === 1 &&
          m.stencilFunc === T.NotEqualStencilFunc && !m.stencilWriteMask && !m.depthWrite && m.depthFunc === T.GreaterDepth),
          "剪影仅测试外部遮挡 " + w);
        h.root.visible = true; h.t = h.clock = 0; h.drawn = 0;
        place(0, 4);
        const dir = gfx.cam.getWorldDirection(new T.Vector3()), back = Math.atan2(dir.x, dir.z);
        const angles = Array.from({length:8}, (_, i) => i * Math.PI / 4).concat(back);
        for (const speed of [0, 1]) for (const face of angles) {
          h.root.rotation.y = face;
          j.actors.animateHumanoid(h, .073, { speed, armed:false });
          const n = diff(proxies); falsePixels += n; poses++;
          ok(n === 0, "空地误染 " + n + " 像素 " + robe + " " + w + " 朝向 " + face + " 速度 " + speed);
        }
        // 关闭模板比较应当复现旧故障，排除未渲染、读到空图等假阳性。
        const mat = proxies[0].material;
        mat.stencilWrite = false; control += diff(proxies); mat.stencilWrite = true;
        place(10.3, -7.45); const housePixels = diff(proxies); wall += housePixels;
        place(12.15, 3.8); const treePixels = diff(proxies); tree += treePixels;
        ok(housePixels > 10 && treePixels > 10, "东侧民居墙后与阔叶树后剪影 " + housePixels + "/" + treePixels);
      }
    }
    const other = G.spawnFoe(-1, ["wolf", 0, 9]), shared = new T.MeshBasicMaterial();
    const g = new T.BoxGeometry(.25,.25,.25), a = new T.Mesh(g, shared), b = new T.Mesh(g, shared);
    const slot = new T.Group(); j.hero.chest.add(slot); slot.add(a); other.a.root.add(b);
    ok(!shared.stencilWrite && a.material !== b.material && a.material.stencilRef === 1 &&
      b.material.stencilRef === other.a.mat.stencilRef && b.material.stencilRef > 1, "动态挂点与敌我共享材质隔离");
    a.removeFromParent(); b.removeFromParent(); slot.removeFromParent();
    g.dispose(); shared.dispose(); a.material.dispose(); b.material.dispose(); G.removeFoe(other);
    ok(gl.getError() === gl.NO_ERROR, "渲染无 WebGL 错误");
    ok(control > 10, "禁用模板复现 " + control + " 像素");
    ok(poses === 144 && falsePixels === 0, poses + " 姿态误染 " + falsePixels + " 像素");
    ok(wall > 0 && tree > 0, "墙后/树后剪影 " + wall + "/" + tree + " 像素");
  } finally {
    r.shadowMap.autoUpdate = auto; gfx.setZoom(zoom);
  }
}

async function combos({j, G, P, EQ, start, wear, go, ok}) {
  const s = await start();
  const saber = "heavy_open swift_up spin_cleave leap_execution";
  const staff = "staff_point_volley staff_sky_ritual";
  const ruyi = "ruyi_sweep ruyi_flurry ruyi_vault ruyi_spin360 ruyi_pillar_smash";
  const cases = [
    ["w_old_sword", "sword", "slash_r upward_l lunge_thrust spin_wave"],
    ["w_wood_saber", "saber", saber], ["w_chitong_saber", "saber", saber],
    ["w_peach_staff", "mage", staff], ["w_leizhu", "mage", staff],
    ["w_fuchen", "mage", "whisk_sweep whisk_circle_wind whisk_turn whisk_palm_wave"],
    ["w_zhu_gourd", "gourd", "finger_point finger_flick finger_taiji finger_volley_backstep"],
    ["w_wraps", "body", "jab_r hook_l shoulder_ram spin_kick sky_double_slam"],
    ["w_ruyi", "rod", "iron_heavy_sweep iron_overhead_crush", 1],
    ["w_ruyi", "rod", "rod_up rod_down rod_spin360 rod_extend_thrust", 2],
    ["w_ruyi", "rod", ruyi, 3], ["w_ruyi", "rod", ruyi, 4],
    ["w_likun_saber", "saber", "duanyue_drag_up duanyue_abyss_slam"],
    ["w_qingming", "sword", "qm_stab qm_cross qm_backstab_x qm_spin_ring qm_sheath_detonate"],
    ["w_bihai", "sword", "bh_wave_cut bh_willow_turn bh_glide_spin bh_tsunami_cleave"],
    ["w_wuya_box", "gourd", "wy_twin_swallow wy_six_stream wy_palm_wall wy_levitate_peacock"],
    ["w_longhun_staff", "mage", "lh_twin_serpent lh_stomp_prison lh_chain_hover lh_dragon_judgement"],
    ["w_zhenhai_gauntlet", "body", "zh_heavy_punch zh_elbow_crush zh_iron_wall_guard zh_quake_stomp zh_xuanwu_meteor"]
  ];
  let total = 0, single;
  for (const [id, style, expected, stage] of cases) {
    G.resetCombat(true); go(0, 4);
    if (stage) s.ruyi = stage;
    wear(id);
    const a = EQ.atkData(), n = a.length, tag = id + (stage || "");
    ok(EQ.curStyleId() === style && a.map(x => x.motion).join(" ") === expected, tag + " 招式顺序");
    ok(a.every(x => x.dur > 0 && x.hit > 0 && x.hit < x.dur * .78 &&
      Number.isFinite(x.mul + x.lunge + x.range) && x.mul > 0), tag + " 命中早于连招取消帧");
    if (id === "w_wood_saber") single = a;
    if (id === "w_chitong_saber") ok(a[0].dur > single[0].dur && a[3].mul > single[3].mul, "赤铜重刀蓄力与伤害");
    if (expected === saber) ok(a[3].dur > a[0].dur && a[0].dur > Math.max(a[1].dur, a[2].dur), "重快快极重 " + id);
    if (id === "w_likun_saber") ok(a[0].dur === .56 && a[1].dur === .78, "断岳双重击时长");
    let ctx;
    j.hero.driveMotion = (pose, attack) => {
      ctx = attack; pose.spinY = 2 * Math.PI; pose.shiftZ = -.21;
    };
    // 只启动首式，后续全部走输入缓冲，检查从末式回首式的同一帧。
    j.startAttack(0);
    for (let i = 0; i < n; ++i) {
      j.tick(.017, false);
      const frame = a[i];
      ok(ctx && ctx.i === i && ctx.n === n && ctx.weaponId === id && ctx.styleId === style &&
        ctx.motion === frame.motion && ctx.t === P.atkT / frame.dur && ctx.hitAt === frame.hit / frame.dur,
        tag + " 动画协议 " + i);
      ok(j.hero.bodyPivot.rotation.y === 2 * Math.PI && j.hero.bodyPivot.position.z === -.21 * j.hero.scale &&
        j.hero.body.parent === j.hero.bodyPivot && j.hero.root.rotation.y === P.face, "整身偏移独立于朝向 " + frame.motion);
      if (id === "w_zhenhai" && i === 4) ok(EQ.armored(), "玄武终式蓄力霸体");
      if (expected === saber && !i) ok(EQ.armored(), "破军首式不受击退 " + id);
      j.input.pressed.atk = true;
      for (let k = 0; k < 45 && P.atkI === i; ++k) j.tick(.025, false);
      const next = (i + 1) % n;
      ok(P.atkI === next && ctx.i === next && ctx.motion === a[next].motion && ctx.t === 0, tag + " 缓冲切段 " + next);
      total++;
    }
    G.resetCombat(true); j.tick(.017, false);
    ok(j.hero.bodyPivot.rotation.y === 0 && j.hero.bodyPivot.position.z === 0, tag + " 中断动作归零");
    delete j.hero.driveMotion;
  }
  s.ruyi = 2; wear("w_ruyi"); j.startAttack(3); P.atkQueued = true;
  s.ruyi = 3; j.onEquipChange();
  ok(P.atkI === -1 && !P.atkQueued && EQ.atkData().length === 5, "升阶清理旧段与缓冲");
  ok(total === cases.reduce((n, row) => n + row[2].split(" ").length, 0), cases.length + " 套连段、" + total + " 式循环");
}

async function comboHits({j, G, P, EQ, fx, start, wear, go, ok}) {
  const s = await start();
  const target = G.spawnFoe(-1, ["wolf", 0, 5]), other = G.spawnFoe(-2, ["wolf", 0, 6]);
  const original = G.damageFoe, log = [];
  G.damageFoe = (victim, dmg, crit, ...args) => {
    log.push({ victim, dmg, crit });
    original(victim, dmg, crit, ...args);
  };
  function setup(id, stage) {
    G.resetCombat(true); go(0, 3);
    if (stage) s.ruyi = stage;
    wear(id); log.length = 0;
    for (const f of [target, other]) Object.assign(f, { x:0, z:f === target ? 5 : 13,
      face:Math.PI, hp:1e6, mhp:1e6, stun:0, brk:0, wet:0, shock:0, rootT:0, eclipse:0 });
  }
  const hits = f => log.filter(row => row.victim === f);
  function advance(t) { for (let i=0; i<Math.round(t*60); ++i) fx.update(1/60, j.gfx.cam); }
  try {
    for (const id of ["w_wood_saber","w_chitong_saber"]) {
      setup(id); j.startAttack(0);
      ok(EQ.armored() && Math.abs(EQ.modifyHurt(100, 0, 5) - 70) < .01, id + " 霸体减伤");
      EQ.onAttackHit(0); ok(target.brk > 0, "第一刀破甲");
      other.z = 1; EQ.onAttackHit(2);
      ok(hits(other).length === 1, "旋身命中身后");
      EQ.onAttackHit(3); ok(target.brk >= 4.5 && hits(other).length === 1, "终式断岳前方重击");
    }
    for (const id of ["w_peach_staff", "w_leizhu"]) {
      setup(id); P.mp -= 30; const mp = P.mp;
      EQ.onAttackHit(0);
      const stars = fx.objs.filter(o => o.kind === "starbolt");
      ok(stars.length === 3 && stars.every(o => o.homing() === target) &&
        stars[0].delay === 0 && stars[1].delay < stars[2].delay, id + " 三连追踪点射");
      advance(.7);
      ok(hits(target).length === 3 && P.mp === mp + 6, "三弹逐一命中回灵");
      other.z = 6.5; j.startAttack(1);
      ok(!P.vx && !P.vz, "擎杖驻足");
      EQ.onAttackHit(1);
      ok(hits(target).length === 4 && hits(other).length === 1, "二式五行阵群伤");
    }
    setup("w_fuchen"); EQ.onAttackHit(1);
    ok(hits(target).length === 2 && target.kbz > 0 && target.kb === 5, "拂尘二段近身震退和符环");
    other.z = 10; EQ.onAttackHit(2); advance(.65);
    ok(hits(target).length === 4, "回身双弧");
    EQ.onAttackHit(3); ok(hits(other).length === 1, "太清灵波贯穿");
    setup("w_zijin_gourd");
    for (let i=0; i<3; ++i) { EQ.onAttackHit(i); advance(.8); }
    EQ.onAttackHit(3);
    ok(fx.objs.filter(o => o.gilded).length === 3, "四次命中剑意齐射");
    setup("w_jingang"); P.hp = P.maxHp / 2; EQ.onAttackHit(4);
    ok(P.hp > P.maxHp / 2 && target.stun > 0, "崩山回血震晕");

    for (let stage=1; stage<=4; ++stage) {
      setup("w_ruyi", stage);
      if (stage > 1) {
        other.z = 1; P.mp -= 20; const mp = P.mp;
        EQ.onAttackHit(stage === 2 ? 2 : 1); advance(.24);
        ok(hits(target).length === 3 && P.mp - mp === (stage === 2 ? 2.5 : 3.5), "旋风与舞花多击只回灵一次 " + stage);
        if (stage > 2) EQ.onAttackHit(3);
        ok(hits(other).length === (stage === 2 ? 3 : 1) && !target.brk, "全周扫击不抢终结破甲 " + stage);
      }
      if (stage === 2) { target.z = 7.4; other.z = 6; other.x = 2; }
      const n = hits(other).length;
      EQ.onAttackHit(EQ.atkData().length - 1);
      ok(target.brk > 0 && (stage !== 2 || hits(other).length === n), "棍法终结破甲与直捅范围 " + stage);
      ok(fx.objs.some(o => o.kind === "fireball") === (stage === 4), "仅四阶追加金罡 " + stage);
    }
    setup("w_ruyi",2); EQ.onAttackHit(2); wear("w_old_sword"); advance(.3);
    ok(hits(target).length === 1, "换装取消棍法后续打点");

    setup("w_likun_saber"); EQ.onAttackHit(1); advance(.6);
    ok(hits(target).length === 4, "断岳重劈与三道追踪地裂");
    setup("w_qingming"); EQ.onAttackHit(2);
    ok(P.z > target.z && hits(target).length === 2 && hits(target).every(h => h.crit) && target.eclipse, "背刺十字双暴击");
    other.eclipse = 1; EQ.onAttackHit(3);
    ok(other.eclipse && target.eclipse && !hits(other).length, "第四段保留远近冥蚀");
    j.startAttack(4); ok(P.vx*Math.sin(P.face) + P.vz*Math.cos(P.face) < 0, "归鞘后撤");
    EQ.onAttackHit(4);
    ok(!other.eclipse && !target.eclipse && hits(other).length === 1, "第五段远近冥蚀一并引爆");
    setup("w_longhun_staff"); other.z = 9.1;
    EQ.onAttackHit(1); ok(target.rootT > 0 && !other.rootT, "水牢禁锢范围");
    other.z = 8.3; target.wet = 0; EQ.onAttackHit(2);
    ok(target.shock > 0 && !target.wet, "三段雷链感电");
    target.shock = 0; EQ.onAttackHit(3);
    ok(target.shock > 0 && target.wet > 0 && other.wet > 0, "四段水雷轰顶刷新两种印记");
    setup("w_zhenhai_gauntlet"); other.z = 1; EQ.onAttackHit(3);
    ok(other.z > 1 && target.z < 5 && hits(other).length === 1, "四段水环聚拢前后敌人");

    // 固定伤害浮动，剔除暴击与防御修正。用旧版完整周期对比新连段实际命中的基础倍率/秒。
    // 同一木桩全吃多段与追击，拂尘在震退圈外测试；不把顿帧和提前输入算进标准周期。
    const random = Math.random;
    let worst = 0;
    try {
      Math.random = () => .5;
      for (const [id, baseline, stage] of [
        ["w_wood_saber",5.22/1.52], ["w_chitong_saber",5.22/1.52],
        ["w_peach_staff",4.2/1.28], ["w_leizhu",4.2/1.28], ["w_fuchen",4.2/1.28],
        ["w_ruyi",4.8/1.38,1], ["w_ruyi",5.31/1.22,2], ["w_ruyi",6.01/1.24,3], ["w_ruyi",7.36/1.20,4],
        ["w_likun_saber",7.35/1.55], ["w_qingming",7.22/1.41], ["w_longhun_staff",5.11/1.39]
      ]) {
        setup(id, stage);
        if (id === "w_fuchen") target.z = 7;
        const frames = EQ.atkData();
        for (let i = 0; i < frames.length; i++) { EQ.onAttackHit(i); advance(.8); }
        const damage = hits(target).reduce((v,h) => v + h.dmg / (h.crit ? 1.72 : 1), 0);
        const dps = damage / P.atk / frames.reduce((v,a) => v + a.dur, 0);
        const delta = Math.abs(dps / baseline - 1);
        ok(delta < .02, "基础倍率/秒 " + id + (stage || "") + " " + dps.toFixed(3) + "/" + baseline.toFixed(3));
        worst = Math.max(worst, delta);
      }
      ok(worst < .02, "12 组基础倍率/秒最大偏差 " + (100 * worst).toFixed(2) + "%");
    } finally { Math.random = random; }
  } finally {
    G.damageFoe = original; G.removeFoe(target); G.removeFoe(other); G.resetCombat(true);
  }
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
