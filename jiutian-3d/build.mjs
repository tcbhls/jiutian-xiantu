// 构建：src/main.js → dist/game.js（单文件 IIFE），并复制 index.html 与 assets/
// 用法：node build.mjs          正式构建（压缩）
//       node build.mjs --dev    不压缩，便于调试
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(root, "dist");
fs.rmSync(path.join(dist, "assets"), { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
const app = JSON.parse(fs.readFileSync(path.join(root, "app.json"), "utf8"));
// 将轻量的 WebGL 特效贴图（assets/vfx/*.png）与全部 UI 图标（assets/icons/**/*，共 ~119KB）编译期内联为 Data URI：
// 彻底根治服务断连 / Wi-Fi 抖动 / no-store 重请求 / file:// / Android WebView 下动态切技能或开行囊出现的 UI 图标裂图与闪烁
const vfxInline = {};
const vfxDir = path.join(root, "assets", "vfx");
if (fs.existsSync(vfxDir)) {
  for (const f of fs.readdirSync(vfxDir)) {
    if (!f.endsWith(".png")) continue;
    vfxInline[`./vfx/${f}`] = "data:image/png;base64," + fs.readFileSync(path.join(vfxDir, f)).toString("base64");
  }
}
const iconInline = {};
function collectIcons(dir, relPrefix) {
  if (!fs.existsSync(dir)) return;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    const rel = `${relPrefix}/${ent.name}`;
    if (ent.isDirectory()) collectIcons(full, rel);
    else if (ent.name.endsWith(".png")) iconInline[rel] = "data:image/png;base64," + fs.readFileSync(full).toString("base64");
    else if (ent.name.endsWith(".svg")) iconInline[rel] = "data:image/svg+xml;base64," + fs.readFileSync(full).toString("base64");
  }
}
collectIcons(path.join(root, "assets", "icons"), "icons");

// 只登记包内实际存在的演出片段。按需请求，空目录不触发 file:// 或网络探测。
const clips = {}, cutinDir = path.join(root, "assets", "cutin");
if (fs.existsSync(cutinDir)) {
  for (const entry of fs.readdirSync(cutinDir, { withFileTypes:true })) {
    if (!entry.isFile()) continue;
    const m = /^([\p{L}\p{N}_-]+)\.(mp4|webm)$/iu.exec(entry.name);
    if (!m || m[1]==="__proto__") continue;
    if (!clips[m[1]] || m[2].toLowerCase()==="mp4") clips[m[1]]="cutin/"+entry.name;
  }
}

await build({
  entryPoints: [path.join(root, "src", "main.js")],
  bundle: true, format: "iife", target: "es2019", minify: !process.argv.includes("--dev"),
  outfile: path.join(dist, "game.js"), legalComments: "none",
  // 台词润色模块可独立交付；缺席时走内置原稿。
  plugins: [{name:"optional-ziwei-lines", setup(ctx) {
    ctx.onResolve({filter:/^\.\/ziwei-lines\.js$/},({resolveDir})=>{
      if(!fs.existsSync(path.join(resolveDir,"ziwei-lines.js"))) return {path:path.join(resolveDir,"ziwei-defaults.js")};
    });
  }}],
  define: {
    __APP_VERSION__: JSON.stringify(app.versionName),
    __OTA_VERSION__: JSON.stringify(app.otaVersion || `${app.versionName}-ota.1`),
    __MIN_NATIVE__: String(app.minNativeCode || app.versionCode),
    __CUTIN_CLIPS__: JSON.stringify(clips),
    __VFX_INLINE__: JSON.stringify(vfxInline),
    __ICON_INLINE__: JSON.stringify(iconInline)
  }
});
let html = fs.readFileSync(path.join(root, "src", "index.html"), "utf8").replace(/__APP_VERSION__/g, app.versionName);
html = html.replace(/src="(icons\/[^"]+)"/g, (m, rel) => iconInline[rel] ? `src="${iconInline[rel]}"` : m);
fs.writeFileSync(path.join(dist, "index.html"), html);
fs.cpSync(path.join(root, "assets"), dist, { recursive: true, force: true });
const kb = (fs.statSync(path.join(dist, "game.js")).size / 1024).toFixed(0);
console.log(`构建完成 v${app.versionName}：dist/index.html + game.js (${kb} KB) + 字体`);
