// 五大修仙特效全套 9 帧实机截屏验收工具（零依赖 Node 原生 WebSocket + 独立无头 Chrome）
// 依次实机验收：Boss妖王黑潮大招 / 七大灵兽技能 / 丹房成丹与炸炉 / 御剑长虹拖尾与水墨剑气 / 九天渡劫天象
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(root, "dist");
const outDir = path.join(root, "tools", ".vfx-suite");
fs.mkdirSync(outDir, { recursive: true });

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
      if (p === "/") p = "/index.html";
      const fp = path.join(distDir, p.replace(/^\/+/, ""));
      if (!fp.startsWith(distDir) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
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
  const { srv, port } = await startStaticServer();
  const tmpProfile = fs.mkdtempSync(path.join(os.tmpdir(), "jt-vfx-suite-"));
  const proc = spawn(chrome, [
    "--headless=new",
    `--user-data-dir=${tmpProfile}`,
    "--remote-debugging-port=0",
    "--window-size=960,540",
    "--use-gl=angle",
    "--enable-webgl",
    "--ignore-gpu-blocklist",
    "--no-first-run",
    "--no-default-browser-check",
    "--mute-audio",
    "about:blank"
  ], { stdio: "ignore" });

  let cdp = null;
  try {
    const dbgPort = await waitDevToolsPort(tmpProfile);
    const targets = await (await fetch(`http://127.0.0.1:${dbgPort}/json/list`)).json();
    const pageTarget = targets.find((t) => t.type === "page") || targets[0];
    cdp = await createCDP(pageTarget.webSocketDebuggerUrl);

    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });

    const evalJS = async (expr) => {
      const r = await cdp.send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + " " + JSON.stringify(r.exceptionDetails.exception));
      return r.result?.value;
    };

    const shot = async (filename) => {
      await evalJS("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))");
      const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
      const fp = path.join(outDir, filename);
      fs.writeFileSync(fp, Buffer.from(data, "base64"));
      console.log("SHOT:", fp);
      return fp;
    };

    await cdp.send("Page.navigate", { url: `http://127.0.0.1:${port}/index.html` });
    for (let i = 0; i < 60; i++) {
      if (await evalJS("!!(window.__jt && window.__jt.begin && window.__jt.fx)")) break;
      await new Promise((r) => setTimeout(r, 150));
    }

    await evalJS(`(async () => {
      const j = window.__jt;
      const s = j.newSave();
      s.realm = 6; s.time = 20; s.x = 0; s.z = -1.8;
      s.flags = { gotS2: 1, gotS3: 1, fly: 1 };
      s.clock = 420 * 0.64; // 清透暮色，最能展现 HD-2D 动态打光与像素层次
      await j.begin(s);
      j.P.x = 0; j.P.z = -1.8; j.P.face = 0.25;
      j.gfx.setZoom(0.96);
      j.paused = true;
      j.ui.hud(false);
      const style = document.createElement("style");
      style.textContent = "#toasts, #zone, #labels, #hud, #pad, #acts { display: none !important; }";
      document.head.appendChild(style);
      // 等待全部 6 套 Google Flow 云端贴图异步解码到位
      await new Promise(r => setTimeout(r, 700));
      j.sim(0.12);
    })()`);

    const resetStage = async () => {
      await evalJS(`(() => {
        const j = window.__jt;
        j.setFly(false, true);
        j.fx.timers.length = 0;
        j.fx.skyMod.darkT = 0; j.fx.skyMod.goldT = 0; j.fx.skyMod.flash = 0;
        j.P.x = 0; j.P.z = -1.8; j.P.y = 0; j.P.face = 0.25;
        j.P.vx = 0; j.P.vz = 0; j.P.atkI = -1;
        j.gfx.setZoom(0.96);
        j.gfx.target.set(0, 1.0, -1.6);
        j.sim(2.4); // 彻底清空上一幕残余特效
      })()`);
    };

    // 1. Boss 妖王黑潮大招 · 邪眼禁阵预警 + 360° 血煞旋风斩
    await resetStage();
    await evalJS(`(() => {
      const j = window.__jt;
      j.fx.abyssTelegraph(-1.6, 0, -1.6, 2.2, 1.1);
      j.fx.abyssTelegraph(1.8, 0, -1.5, 2.0, 1.1);
      j.fx.bossSpinSlash(0, 0, -1.8, 3.2, "blood");
      j.sim(0.11);
    })()`);
    await shot("01_boss_abyss_rune_spin.png");

    // 2. Boss 妖王黑潮大招 · 猩红+暗紫黑潮魔爆巅峰帧（Flow Veo abyss_eruption.png）
    await resetStage();
    await evalJS(`(() => {
      const j = window.__jt;
      j.fx.bossRage(0, 0, -1.8, 3.6, "abyss");
      j.sim(0.38); // 定格第 6-7 帧猩红血环+暗紫魔柱爆发巅峰！
    })()`);
    await shot("02_boss_abyss_eruption.png");

    // 3. 灵兽组 A：左-赤焰幼狐火球爆炸 / 中-玄龟青玉护盾穹顶 / 右-青鸾翠玉治愈八卦阵
    await resetStage();
    await evalJS(`(() => {
      const j = window.__jt;
      j.fx.petFoxHit(-3.0, 0, -1.6);
      j.fx.petTurtleShield(0, 0, -1.8, () => j.P);
      j.fx.petLuanHeal(3.0, 0, -1.6);
      j.sim(0.24);
    })()`);
    await shot("03_pets_fox_turtle_luan.png");

    // 4. 灵兽组 B：左-白虎金煞交叉双爪斩 / 中-雷豹紫雷瞬劈 / 右-鲲鹏玄冰海潮巨浪爆
    await resetStage();
    await evalJS(`(() => {
      const j = window.__jt;
      j.fx.petTigerSlash(-3.1, 0, -1.6, 0.3);
      j.fx.petLeopardZap(-0.1, 0, -1.8);
      j.fx.petKunTide(3.0, 0, -1.6, 2.3);
      j.sim(0.16);
    })()`);
    await shot("04_pets_tiger_leopard_kun.png");

    // 5. 丹房成丹：耀金八卦丹阵 + 金光气旋 + 金霞瑞爆
    await resetStage();
    await evalJS(`(() => {
      const j = window.__jt;
      j.fx.alchemySuccess(0, 0, -1.8);
      j.sim(0.26);
    })()`);
    await shot("05_alchemy_success.png");

    // 6. 丹房炸炉：Google Flow Veo 原色烈焰爆炸 + 翻涌黑烟蘑菇云
    await resetStage();
    await evalJS(`(() => {
      const j = window.__jt;
      j.fx.alchemyExplode(0, 0, -1.8);
      j.sim(0.32);
    })()`);
    await shot("06_alchemy_explode.png");

    // 7. 御剑飞行水墨青莲长虹拖尾 + 国风泼墨剑气弯月斩（沿弧线真实御剑滑翔拉出长虹！）
    await resetStage();
    await evalJS(`(() => {
      const j = window.__jt;
      j.setFly(true, true);
      // 模拟沿弧线御剑高速飞行 0.55s，实时喂点给 flyRibbon 拉出飘逸像素长虹！
      const steps = 28;
      for (let i = 0; i <= steps; i++) {
        const k = i / steps;
        const ang = -0.8 + k * 1.4;
        const x = -2.8 + k * 5.2;
        const z = -1.2 - Math.sin(k * Math.PI) * 1.6;
        const dx = 5.2 / steps, dz = -Math.cos(k * Math.PI) * Math.PI * 1.6 / steps;
        j.P.x = x; j.P.z = z; j.P.y = 0.72; j.P.face = Math.atan2(dx, dz);
        j.hero.root.position.set(x, 0.72, z);
        j.hero.root.rotation.y = j.P.face;
        j.fx.pushRibbon(j.flyRibbon, x - Math.sin(j.P.face) * 0.45, 0.72, z - Math.cos(j.P.face) * 0.45, j.P.face, true, 0.024);
        if (i % 2 === 0) j.fx.add({ x, y: 0.7, z, vx: 0, vy: 0.15, vz: 0, life: 0.45, size: 0.11, color: i % 4 ? 0x8be8ff : 0xffffff, glow: 1, shrink: true });
        j.fx.update(0.024, j.gfx.cam);
      }
      // 飞抵前方同时挥出一道带 Google Flow slash_mask.png 的国风泼墨青金弯月剑气！
      j.fx.slashArc(j.P.x, j.P.y, j.P.z, j.P.face, { palette: "sword", radius: 2.4, arc: Math.PI * 1.05, dir: 1, life: 0.35, yOff: 0.35 });
      j.gfx.target.set(0.0, 1.0, -1.8);
      j.sim(0.06);
    })()`);
    await shot("07_fly_ribbon_ink_slash.png");

    // 8. 渡劫天象 · 高潮（天色骤暗 + 高空旋转 3D 劫云雷环 + 金紫双阵 + 紫金大劫雷劈落！）
    await resetStage();
    await evalJS(`(() => {
      const j = window.__jt;
      j.gfx.setZoom(0.84); // 略拉远展示高空压顶劫云与地面双八卦阵全景！
      j.gfx.target.set(0, 2.2, -1.8);
      j.fx.tribulation(0, 0, -1.8, { success: true });
      j.sim(1.52); // 刚好命中第 3 道压轴紫金大劫雷劈落瞬间！
    })()`);
    await shot("08_tribulation_storm_bolt.png");

    // 9. 渡劫天象 · 成仙终幕（劫云散开天转耀金 + 金霞大爆 + 冲天仙光柱！）
    await evalJS(`(() => {
      const j = window.__jt;
      j.sim(0.50); // 到达 2.02s 终幕成仙金霞爆发瞬间！
    })()`);
    await shot("09_tribulation_ascend.png");

    console.log("SUITE_DONE");
  } finally {
    try { cdp?.close(); } catch (_) {}
    try { proc.kill(); } catch (_) {}
    srv.close();
    setTimeout(() => { try { fs.rmSync(tmpProfile, { recursive: true, force: true }); } catch (_) {} }, 500);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
