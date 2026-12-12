// 本地开发与局域网手机免装 APK 热预览服务器
// 用法：
//   node serve.mjs [端口]           —— 静态预览服务（电脑 + 同一 Wi-Fi 手机直连）
//   node serve.mjs [端口] --watch   —— 开启源码热监听：src/*.js 一保存毫秒级自动重编并通知电脑/手机浏览器自动热刷新！
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const watchMode = args.includes("--watch");
const numArg = args.find((a) => /^\d+$/.test(a));
const port = numArg ? +numArg : 8765;

const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2",
  ".glb": "model/gltf-binary", ".txt": "text/plain; charset=utf-8", ".apk": "application/vnd.android.package-archive"
};

function lanIps() {
  const out = [], nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === "IPv4" && !net.internal && !net.address.startsWith("169.254.")) out.push(net.address);
    }
  }
  return out;
}

/* ---------- SSE 热刷新通道（--watch 模式下自动注入 index.html） ---------- */
const clients = new Set();
function notifyReload() {
  for (const res of clients) { try { res.write("data: reload\n\n"); } catch (_) {} }
}

const LIVE_SNIPPET = `<script>(function(){try{var es=new EventSource("/__dev_sse");es.onmessage=function(e){if(e.data==="reload"){try{if(window.__jt&&window.__jt.S)window.__jt.G.save();}catch(_){}location.reload();}};}catch(_){}})();</script>`;

if (watchMode) {
  const srcDir = path.join(root, "jiutian-3d", "src");
  const j3dDir = path.join(root, "jiutian-3d");
  let building = false, queued = false, timer = null;
  const runBuild = () => {
    if (building) { queued = true; return; }
    building = true;
    const p = spawn(process.execPath, ["build.mjs", "--dev"], { cwd: j3dDir, stdio: "inherit" });
    p.on("exit", (code) => {
      building = false;
      if (code === 0) notifyReload();
      if (queued) { queued = false; runBuild(); }
    });
  };
  runBuild();
  fs.watch(srcDir, { recursive: true }, (_ev, file) => {
    if (!file || (!file.endsWith(".js") && !file.endsWith(".html"))) return;
    clearTimeout(timer);
    timer = setTimeout(() => { console.log(`[热编译] 检测到改动: ${file}`); runBuild(); }, 90);
  });
}

http.createServer((req, res) => {
  const rawPath = req.url.split("?")[0];
  if (rawPath === "/__dev_sse") {
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", connection: "keep-alive" });
    res.write(": ok\n\n");
    clients.add(res);
    req.on("close", () => clients.delete(res));
    return;
  }
  let p = decodeURIComponent(rawPath);
  if (p === "/" || p === "/3d") {
    const ips = lanIps();
    const url3d = "/jiutian-3d/dist/index.html";
    const lanList = ips.map((ip) => `<li>手机连同一 Wi-Fi 浏览器直开（免装 APK）：<b>http://${ip}:${port}${url3d}</b></li>`).join("");
    res.writeHead(200, { "content-type": types[".html"] });
    return res.end(`<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
      <title>九天仙途 · 开发调试入口</title>
      <body style="background:#16130f;color:#f3e9d2;font-family:sans-serif;padding:24px;line-height:1.8;max-width:680px;margin:0 auto">
      <h2 style="color:#e0b34a;margin-top:0">⚡ 九天仙途 · 免装 APK 开发热预览</h2>
      <p><a href="${url3d}" style="display:inline-block;padding:12px 24px;background:#b5483a;color:#fff;text-decoration:none;font-weight:bold;border:2px solid #e0b34a">▶ 进入 2.5D《青云篇》（含内置天道调试台）</a></p>
      <p><a href="/jiutian-app/dist/九天仙途.html" style="color:#9ff2ff">📖 打开原版《九天仙途》文字版参考</a></p>
      <hr style="border-color:#3a3228">
      <h3 style="color:#e0b34a">📱 手机免下载免装 APK 实时试玩：</h3>
      <ul>${lanList || "<li>未检测到局域网网卡，可在本机使用 http://localhost:" + port + url3d + "</li>"}</ul>
      <p style="color:#c9bda6;font-size:14px">提示：进入游戏后点右上角<b>「调试」</b>（或按键盘 <b>~ / F2</b>、手机连点左上角头像 3 下）即可一键跳章节、切如意棒 1~4 阶、全图瞬移、开无敌零 CD、召唤 Boss 木桩！代码一保存网页会自动保存当前进度并热刷新。</p>
      </body>`);
  }
  const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end("not found"); }
  const ext = path.extname(f).toLowerCase();
  const cacheCtl = (ext === ".png" || ext === ".svg" || ext === ".woff2") ? "public, max-age=300" : "no-store";
  res.writeHead(200, { "content-type": types[ext] || "application/octet-stream", "cache-control": cacheCtl });
  if (watchMode && ext === ".html" && p.endsWith("/jiutian-3d/dist/index.html")) {
    const html = fs.readFileSync(f, "utf8").replace("</body>", LIVE_SNIPPET + "</body>");
    return res.end(html);
  }
  fs.createReadStream(f).pipe(res);
}).listen(port, "0.0.0.0", () => {
  const ips = lanIps();
  console.log("\n========================================================");
  console.log("  九天仙途 · 2.5D 开发热调试服务器已启动" + (watchMode ? " [源码自动热重编 ON]" : ""));
  console.log("--------------------------------------------------------");
  console.log(`  电脑直开: http://localhost:${port}/jiutian-3d/dist/index.html`);
  for (const ip of ips) console.log(`  手机直连: http://${ip}:${port}/jiutian-3d/dist/index.html  (同一Wi-Fi免装APK!)`);
  console.log("  游戏内按 [~] 或 [F2] 或点右上角 [调试] 秒开天道调试台");
  console.log("========================================================\n");
});
