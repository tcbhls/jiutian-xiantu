// 零依赖自动化特效实机多帧截屏验收工具（Node 原生 WebSocket + 独立临时无头 Chrome，不干扰日常浏览器）
// 用法：node tools/vfx-capture.mjs [--out 目录] [--night]
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(root, "dist");
const outArgIdx = process.argv.indexOf("--out");
const outDir = outArgIdx > 0 ? path.resolve(process.argv[outArgIdx + 1]) : path.join(root, "tools", ".vfx-shots");
const useDusk = !process.argv.includes("--day");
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
  const tmpProfile = fs.mkdtempSync(path.join(os.tmpdir(), "jt-vfx-chrome-"));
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

    const url = `http://127.0.0.1:${port}/index.html`;
    await cdp.send("Page.navigate", { url });
    // 等待游戏初始化完 window.__jt
    for (let i = 0; i < 60; i++) {
      const ok = await evalJS("!!(window.__jt && window.__jt.begin && window.__jt.fx)");
      if (ok) break;
      await new Promise((r) => setTimeout(r, 150));
    }

    // 进入实机场景（筑基圆满，解锁全技能，站青云镇中央空旷广场无屋顶遮挡，隐藏 toast/zone 专注 1:1 验收特效）
    await evalJS(`(async () => {
      const j = window.__jt;
      const s = j.newSave();
      s.realm = 6; s.time = 20; s.x = 0; s.z = -1.8;
      s.flags = { gotS2: 1, gotS3: 1, fly: 1 };
      s.clock = ${useDusk ? "420 * 0.64" : "420 * 0.25"};
      await j.begin(s);
      j.P.x = 0; j.P.z = -1.8; j.P.face = 0.25;
      j.P.mp = 999; j.P.maxMp = 999; j.P.hp = 999; j.P.maxHp = 999;
      j.gfx.setZoom(1.0);
      j.paused = true;
      j.ui.hud(false);
      // 隐藏 DOM 提示横幅与浮标，只保留纯净 WebGL 画面
      const style = document.createElement("style");
      style.textContent = "#toasts, #zone, #labels, #hud, #pad, #acts { display: none !important; }";
      document.head.appendChild(style);
      // 等待 Google Flow 云端贴图异步加载完成
      await new Promise(r => setTimeout(r, 450));
      j.sim(0.12);
    })()`);

    const resetStage = async () => {
      await evalJS(`(() => {
        const j = window.__jt;
        j.P.x = 0; j.P.z = -1.8; j.P.face = 0.25;
        j.P.cd1 = 0; j.P.cd2 = 0; j.P.cd3 = 0; j.P.mp = 999;
        j.P.atkI = -1; j.P.vx = 0; j.P.vz = 0;
        j.gfx.target.set(j.P.x + 0.4, j.P.y + 1.0, j.P.z + 0.4);
        j.sim(1.5); // 清空上一幕残余特效
      })()`);
    };

    // 1. 普攻重斩：3D 弯月剑气弧面（金/青双段）
    await resetStage();
    await evalJS(`(() => {
      const j = window.__jt;
      j.fx.slashArc(j.P.x, j.P.y, j.P.z, j.P.face, { palette: "sword", radius: 2.35, arc: Math.PI * 1.05, dir: 1, tilt: 0.16, life: 0.3 });
      j.fx.slashArc(j.P.x, j.P.y + 0.2, j.P.z, j.P.face, { palette: "gold", radius: 1.85, arc: Math.PI * 0.92, dir: -1, tilt: -0.1, life: 0.28 });
      j.fx.hit(j.P.x + Math.sin(j.P.face)*1.7, j.P.y + 0.95, j.P.z + Math.cos(j.P.face)*1.7, true);
      j.sim(0.08);
    })()`);
    await shot("01_slash_arc.png");

    // 2. 御剑术 (s1)：剑尖破风冲击锥 + 棱面飞剑
    await resetStage();
    await evalJS(`(() => {
      const j = window.__jt;
      j.castS1();
      j.sim(0.11);
    })()`);
    await shot("02_s1_sword.png");

    // 3. 万剑归宗 (s2)：贴地青莲法阵 + 拧转气旋 + 9柄环绕棱面飞剑
    await resetStage();
    await evalJS(`(() => {
      const j = window.__jt;
      j.castS2();
      j.sim(0.24);
    })()`);
    await shot("03_s2_array.png");

    // 4. 五雷咒蓄势 (s3 - Phase 1)：八卦五雷法阵 + 聚雷漩涡 + 紫电微光
    await resetStage();
    await evalJS(`(() => {
      const j = window.__jt;
      j.P.face = 0.2;
      j.castS3();
      j.gfx.target.set(j.P.x + Math.sin(j.P.face)*2.2, j.P.y + 0.9, j.P.z + Math.cos(j.P.face)*2.2);
      j.sim(0.22);
    })()`);
    await shot("04_s3_rune.png");

    // 5. 五雷咒天雷劈落瞬间 (s3 - Phase 2)：3D 锯齿天雷 + Flow Veo 紫雷爆穹顶 (第 5 帧高潮) + HD-2D 紫光
    await evalJS(`(() => {
      const j = window.__jt;
      j.sim(0.32); // 越过 0.35s 蓄势约 0.19s，正好撞上 Flow Veo 紫霄穹顶炸裂+天雷同框的巅峰帧！
    })()`);
    await shot("05_s3_strike.png");

    // 6. 五雷咒星芒炸裂与火星消散帧 (s3 - Phase 3)：Flow Veo 十字雷芒星爆 + 像素电火花四散
    await evalJS(`(() => {
      const j = window.__jt;
      j.sim(0.34);
    })()`);
    await shot("06_s3_aftermath.png");

    const consoleCount = await evalJS("window.__jt.fx.meshFx.length");
    console.log("DONE. Active meshFx:", consoleCount);
  } finally {
    try { cdp?.close(); } catch (_) {}
    try { proc.kill(); } catch (_) {}
    srv.close();
    setTimeout(() => { try { fs.rmSync(tmpProfile, { recursive: true, force: true }); } catch (_) {} }, 500);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
