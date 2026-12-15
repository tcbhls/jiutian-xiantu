// 回归与批量战斗共用的隔离浏览器，只在回环地址提供构建目录。
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(root, "dist");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".glb": "model/gltf-binary"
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
      const stat = fs.statSync(fp);
      const mime = MIME[path.extname(fp).toLowerCase()] || "application/octet-stream";
      const range = req.headers.range;
      if (range && /^bytes=\d+-\d*$/.test(range)) {
        const [sStr, eStr] = range.slice(6).split("-");
        const start = Number(sStr), end = eStr ? Math.min(stat.size - 1, Number(eStr)) : stat.size - 1;
        res.writeHead(206, {
          "content-type": mime, "accept-ranges": "bytes", "cache-control": "no-store",
          "content-range": `bytes ${start}-${end}/${stat.size}`, "content-length": end - start + 1
        });
        fs.createReadStream(fp, { start, end }).pipe(res);
      } else {
        res.writeHead(200, { "content-type": mime, "accept-ranges": "bytes", "content-length": stat.size, "cache-control": "no-store" });
        fs.createReadStream(fp).pipe(res);
      }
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

function createCDP(wsUrl,errors) {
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
    ws.addEventListener("close",()=>{ for(const p of pending.values()) p.rej(Error("浏览器连接意外中断")); pending.clear(); });
  });
}

export async function withGame(run) {
  const errors=[];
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
    cdp = await createCDP(pageTarget.webSocketDebuggerUrl,errors);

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
    // 两次主动回收后取同一浏览器会话的存活堆；不以某一帧的峰值代替泄漏诊断。
    async function heap() {
      await evalJS("new Promise(r=>setTimeout(r,80))");
      await cdp.send("HeapProfiler.collectGarbage");
      await cdp.send("HeapProfiler.collectGarbage");
      const h=await cdp.send("Runtime.getHeapUsage"), d=await cdp.send("Memory.getDOMCounters");
      return {bytes:h.usedSize,nodes:d.nodes,listeners:d.jsEventListeners};
    }
    return await run({evalJS,errors,mobile,heap,cdp});
  } finally {
    cdp?.close(); srv.close();
    if (proc.exitCode === null) proc.kill();
    if (path.dirname(tmpProfile) === os.tmpdir() && path.basename(tmpProfile).startsWith("jt-vfx-chrome-")) {
      await fs.promises.rm(tmpProfile, { force: true, recursive: true, maxRetries: 6, retryDelay: 250 });
    }
  }
}
