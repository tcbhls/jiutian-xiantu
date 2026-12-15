// 打包安卓 APK（不依赖 Gradle / Android Studio，直接调用 SDK 构建工具）
// 用法：node build-apk.mjs          → 先构建网页，再出 dist/九天仙途-v<版本>.apk
//       node build-apk.mjs --install → 出包后用 adb 装到已连接的手机（需开启 USB 调试）
// 工具链：.toolchain/ 下的便携 JDK 17 + Android SDK（build-tools 34 / platform 34）。
// 签名：android/keystore/jiutian.keystore（首次自动生成）。这个文件要留好——
//       以后每次更新都用它签名，手机上才能覆盖安装并保留存档；换了签名就只能卸载重装。
// 3D 版与文字版是两个独立的应用（包名不同），可以同时装在手机上。
import fs from "node:fs";
import { releasePaths } from "../scripts/release-files.mjs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const app = JSON.parse(fs.readFileSync(path.join(root, "app.json"), "utf8"));
const tc = path.join(root, "..", "jiutian-app", ".toolchain");   // 与文字版共用一套便携工具链
const jdk = fs.readdirSync(tc).map((d) => path.join(tc, d)).find((d) => /jdk/i.test(path.basename(d)) && fs.existsSync(path.join(d, "bin", "java.exe")));
const sdk = path.join(tc, "sdk");
if (!jdk || !fs.existsSync(sdk)) { console.error("缺少工具链：请先按 README 的「重装工具链」一节准备 .toolchain/"); process.exit(1); }
const btDir = path.join(sdk, "build-tools");
const bt = path.join(btDir, fs.readdirSync(btDir).sort().pop());
const platDir = path.join(sdk, "platforms");
const androidJar = path.join(platDir, fs.readdirSync(platDir).sort().pop(), "android.jar");
const java = path.join(jdk, "bin", "java.exe"), javac = path.join(jdk, "bin", "javac.exe"), keytool = path.join(jdk, "bin", "keytool.exe");

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { stdio: ["ignore", "pipe", "pipe"], encoding: "utf8", ...opts });
  if (r.status !== 0) {
    console.error(`✗ ${path.basename(cmd)} ${args.slice(0, 3).join(" ")} …\n${r.stdout || ""}${r.stderr || ""}`);
    process.exit(1);
  }
  return r.stdout || "";
}
function walk(dir, ext, out = []) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) walk(p, ext, out); else if (p.endsWith(ext)) out.push(p);
  }
  return out;
}

/* 1. 构建网页，并按热更同一份发布文件清单复制进 android/app/src/main/assets/ */
run(process.execPath, [path.join(root, "build.mjs")]);
{
  const assets = path.join(root, "android", "app", "src", "main", "assets");
  fs.rmSync(assets, { recursive: true, force: true });
  fs.mkdirSync(assets, { recursive: true });
  for (const f of releasePaths(root)) {
    const dst = path.join(assets, f);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(path.join(root, "dist", f), dst);
  }
}

const main = path.join(root, "android", "app", "src", "main");
const out = path.join(root, "android", "build");
fs.rmSync(out, { recursive: true, force: true });
for (const d of ["gen", "classes", "dex"]) fs.mkdirSync(path.join(out, d), { recursive: true });

/* 2. 资源编译 + 链接（版本号、包名取自 app.json） */
console.log("· 编译资源");
run(path.join(bt, "aapt2.exe"), ["compile", "--dir", path.join(main, "res"), "-o", path.join(out, "res.zip")]);
run(path.join(bt, "aapt2.exe"), ["link", "-o", path.join(out, "base.apk"), "-I", androidJar,
  "--manifest", path.join(main, "AndroidManifest.xml"), "-A", path.join(main, "assets"), "--java", path.join(out, "gen"),
  "--min-sdk-version", String(app.minSdk), "--target-sdk-version", String(app.targetSdk),
  "--version-code", String(app.versionCode), "--version-name", app.versionName,
  "--rename-manifest-package", app.packageName, path.join(out, "res.zip")]);

/* 3. Java → class → dex */
console.log("· 编译 Java");
const sources = [...walk(path.join(main, "java"), ".java"), ...walk(path.join(out, "gen"), ".java")];
// SDK 自带的编译期占位类供 Java 8 使用，实际转换由 D8 完成，不打入安装包。
const bootClassPath = [path.join(bt, "core-lambda-stubs.jar"), androidJar].join(path.delimiter);
run(javac, ["-encoding", "UTF-8", "-source", "8", "-target", "8", "-Xlint:-options", "-bootclasspath", bootClassPath, "-d", path.join(out, "classes"), ...sources]);
run(java, ["-cp", path.join(bt, "lib", "d8.jar"), "com.android.tools.r8.D8", "--release", "--lib", androidJar, "--min-api", String(app.minSdk),
  "--output", path.join(out, "dex"), ...walk(path.join(out, "classes"), ".class")]);

/* 4. 把 classes.dex 放进 APK，修正 Windows aapt2 写入的反斜杠路径，对齐，签名 */
console.log("· 打包签名");
run(path.join(bt, "aapt.exe"), ["add", "base.apk", "classes.dex"], { cwd: (fs.copyFileSync(path.join(out, "dex", "classes.dex"), path.join(out, "classes.dex")), out) });

/**
 * 原位修正 ZIP 中央目录与本地文件头里的 Windows 反斜杠 `\` → POSIX `/`。
 * Android AssetManager / WebView 严格要求 `/`；原位单字节替换（0x5C→0x2F）不改动偏移、CRC32 及 resources.arsc 的 STORED 压缩方式。
 */
function normalizeZipSeparators(zipPath) {
  const buf = fs.readFileSync(zipPath);
  // 从文件尾向前定位 EOCD（0x06054b50），最多回溯 65557 字节
  let eocd = -1;
  const minPos = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minPos; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      const commentLen = buf.readUInt16LE(i + 20);
      if (i + 22 + commentLen === buf.length) { eocd = i; break; }
    }
  }
  if (eocd < 0) throw new Error(`无效 ZIP（未找到 EOCD）：${zipPath}`);
  const total = buf.readUInt16LE(eocd + 10);
  const cdOffset = buf.readUInt32LE(eocd + 16);
  let pos = cdOffset, fixed = 0;
  for (let n = 0; n < total; n++) {
    if (buf.readUInt32LE(pos) !== 0x02014b50) throw new Error(`无效中央目录头 @${pos}`);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const lfhOffset = buf.readUInt32LE(pos + 42);
    const nameStart = pos + 46;
    let changed = false;
    for (let j = 0; j < nameLen; j++) {
      if (buf[nameStart + j] === 0x5c) { buf[nameStart + j] = 0x2f; changed = true; }
    }
    if (changed) {
      if (buf.readUInt32LE(lfhOffset) !== 0x04034b50) throw new Error(`无效本地文件头 @${lfhOffset}`);
      const lfhNameLen = buf.readUInt16LE(lfhOffset + 26);
      if (lfhNameLen !== nameLen) throw new Error(`本地/中央文件名长度不一致 @${lfhOffset}`);
      for (let j = 0; j < lfhNameLen; j++) {
        if (buf[lfhOffset + 30 + j] === 0x5c) buf[lfhOffset + 30 + j] = 0x2f;
      }
      fixed++;
    }
    pos += 46 + nameLen + extraLen + commentLen;
  }
  if (fixed > 0) fs.writeFileSync(zipPath, buf);
  return { total, fixed };
}

/** 扫描最终签名 APK 的全部 ZIP 条目，确保零反斜杠且关键子目录资源均已正确打包 */
function assertApkEntriesClean(zipPath) {
  const buf = fs.readFileSync(zipPath);
  let eocd = -1;
  const minPos = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minPos; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50 && i + 22 + buf.readUInt16LE(i + 20) === buf.length) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("成品 APK 无法解析 EOCD");
  const total = buf.readUInt16LE(eocd + 10);
  let pos = buf.readUInt32LE(eocd + 16);
  const names = new Set();
  const bad = [];
  for (let n = 0; n < total; n++) {
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const name = buf.subarray(pos + 46, pos + 46 + nameLen).toString("utf8");
    names.add(name);
    if (name.includes("\\")) bad.push(name);
    pos += 46 + nameLen + extraLen + commentLen;
  }
  if (bad.length > 0) throw new Error(`APK 仍含反斜杠路径（${bad.length} 条），首条：${bad[0]}`);
  const required = [
    "res/xml/file_paths.xml",
    "assets/index.html",
    "assets/game.js",
    "assets/icons/items/coin.png",
    "assets/icons/skills/atk.svg",
    "assets/portraits/hero.png",
    "assets/vfx/rune_thunder.png"
  ];
  const missing = required.filter((r) => !names.has(r));
  if (missing.length > 0) throw new Error(`APK 缺少关键资源：${missing.join(", ")}`);
  return names.size;
}

const norm = normalizeZipSeparators(path.join(out, "base.apk"));
console.log(`  · 规范化 ZIP 路径：修正 ${norm.fixed} 条子目录反斜杠（共 ${norm.total} 项）`);
run(path.join(bt, "zipalign.exe"), ["-f", "-p", "4", path.join(out, "base.apk"), path.join(out, "aligned.apk")]);

const ks = path.join(root, "..", "jiutian-app", "android", "keystore", "jiutian.keystore");   // 与文字版同一把签名密钥
const ksPass = "jiutian2026";
if (!fs.existsSync(ks)) {
  fs.mkdirSync(path.dirname(ks), { recursive: true });
  console.log("· 首次打包：生成签名密钥 android/keystore/jiutian.keystore（请备份）");
  run(keytool, ["-genkeypair", "-keystore", ks, "-storepass", ksPass, "-keypass", ksPass, "-alias", "jiutian", "-keyalg", "RSA", "-keysize", "2048",
    "-validity", "36500", "-dname", "CN=JiuTian XianTu, O=Personal, C=CN"]);
}
const apk = path.join(root, "dist", `仙途青云篇-v${app.versionName}.apk`);
fs.mkdirSync(path.dirname(apk), { recursive: true });
run(java, ["-jar", path.join(bt, "lib", "apksigner.jar"), "sign", "--ks", ks, "--ks-pass", "pass:" + ksPass, "--key-pass", "pass:" + ksPass,
  "--ks-key-alias", "jiutian", "--out", apk, path.join(out, "aligned.apk")]);
const verify = run(java, ["-jar", path.join(bt, "lib", "apksigner.jar"), "verify", "--verbose", apk]);
fs.rmSync(apk + ".idsig", { force: true });
const entryCount = assertApkEntriesClean(apk);
// 保留既有中文包名，同时提供可直接上传至发布页的稳定文件名。
fs.copyFileSync(apk, path.join(root,"dist","jiutian-3d-v"+app.versionName+".apk"));

console.log(`✓ ${path.relative(root, apk)}  ${(fs.statSync(apk).size / 1024).toFixed(0)} KB  版本 ${app.versionName} (${app.versionCode})  ZIP条目 ${entryCount}（0 反斜杠）`);
console.log("  " + verify.split(/\r?\n/).filter((l) => /Verified using v[123]/.test(l)).join(" | "));

/* 5. 可选：装到手机 */
if (process.argv.includes("--install")) {
  const adb = [path.join(sdk, "platform-tools", "adb.exe"), "adb"].find((p) => p === "adb" || fs.existsSync(p));
  const r = spawnSync(adb, ["install", "-r", apk], { stdio: "inherit" });
  if (r.error || r.status !== 0) console.error("adb 安装失败：确认手机已开启 USB 调试并已连接；或直接把 APK 传到手机上点开安装。");
}
