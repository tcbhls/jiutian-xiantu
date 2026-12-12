// 构建：把 src/ 源码树按 manifest.json 的顺序内联成单文件
//   dist/九天仙途.html                         —— 浏览器直接打开 / 发给别人
//   android/app/src/main/assets/index.html     —— 安卓壳加载的页面
// 用法：node build.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(root, "src");
const mf = JSON.parse(fs.readFileSync(path.join(src, "manifest.json"), "utf8"));
const pkg = JSON.parse(fs.readFileSync(path.join(root, "app.json"), "utf8"));
const read = (rel) => fs.readFileSync(path.join(src, rel), "utf8").replace(/\s+$/, "");

/* 语法检查：任何一个模块写坏了都在这里拦住，不产出坏包 */
let bad = 0;
for (const rel of mf.js) {
  try { new Function(read(rel)); } catch (e) { bad++; console.error(`✗ 语法错误 ${rel}: ${e.message}`); }
}
if (bad) { console.error(`共 ${bad} 个模块有语法错误，已中止构建。`); process.exit(1); }

const css = mf.css.map(read).join("\n\n");
const js = mf.js.map((rel) => `<script>\n${read(rel).replace(/<\/script>/gi, "<\\/script>")}\n</script>`).join("\n");
let html = fs.readFileSync(path.join(src, "index.template.html"), "utf8");
html = html.replace("/*__CSS__*/", () => css).replace("<!--__JS__-->", () => js);
html = html.replace(/__APP_VERSION__/g, pkg.versionName);

const outs = [path.join(root, "dist", "九天仙途.html"), path.join(root, "android", "app", "src", "main", "assets", "index.html")];
for (const o of outs) { fs.mkdirSync(path.dirname(o), { recursive: true }); fs.writeFileSync(o, html, "utf8"); }
console.log(`构建完成 v${pkg.versionName}：css ${mf.css.length} 个模块，js ${mf.js.length} 个模块，${(html.length / 1024).toFixed(0)} KB`);
for (const o of outs) console.log("  → " + path.relative(root, o));
