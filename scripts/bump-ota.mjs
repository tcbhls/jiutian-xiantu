#!/usr/bin/env node
// 云端自动热更版本号递增器：供 GitHub Actions 在纯前端提交后自动生成下一版 otaVersion 与更新日志
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const gameDir = path.join(root, "jiutian-3d");
const appPath = path.join(gameDir, "app.json");
const manifestPath = path.join(gameDir, "version.json");

const verRe = /^(\d{1,8})\.(\d{1,8})\.(\d{1,8})(?:-ota\.(\d{1,8}))?$/;
function cmpVer(a, b) {
  const x = verRe.exec(a || ""), y = verRe.exec(b || "");
  if (!x || !y) return NaN;
  for (let i = 1; i <= 4; i++) {
    const d = Number(x[i] || 0) - Number(y[i] || 0);
    if (d) return Math.sign(d);
  }
  return 0;
}

function setOutput(key, val) {
  const outFile = process.env.GITHUB_OUTPUT;
  if (outFile) fs.appendFileSync(outFile, `${key}=${val}\n`);
}

function latestCommitSummary() {
  try {
    const msg = execFileSync("git", ["log", "-1", "--pretty=%s"], { cwd: root, encoding: "utf8" }).trim();
    if (!msg || /\[(skip ci|skip ota)\]/i.test(msg)) return "";
    // 去掉角色前缀（如 gemini-story: / ui: / lead:），使更新日志更贴近玩家阅读习惯
    return msg.replace(/^[a-z0-9_-]+:\s*/i, "").trim().slice(0, 120);
  } catch {
    return "";
  }
}

const app = JSON.parse(fs.readFileSync(appPath, "utf8"));
const prev = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, "utf8")) : null;

// 若 versionName 或 minNativeCode 高于线上已发布版本，说明需要本机 keystore 签名出新 APK，云端不越权发布半成品
if (prev && (app.versionName !== prev.versionName || app.minNativeCode > prev.minNativeCode)) {
  console.log(`· 检测到版本或原生底包升级 (${prev.versionName}/${prev.minNativeCode} -> ${app.versionName}/${app.minNativeCode})，跳过云端纯 OTA，请在本机运行 node scripts/publish-release.mjs 发布签名 APK。`);
  setOutput("skip", "true");
  setOutput("reason", "native-upgrade-required");
  process.exit(0);
}

const prevOta = prev?.otaVersion || `${app.versionName}-ota.0`;
const cmp = cmpVer(app.otaVersion, prevOta);
let nextOta = app.otaVersion;
let bumped = false;

if (!(cmp > 0)) {
  const m = verRe.exec(prevOta);
  const seq = m ? Number(m[4] || 0) + 1 : 1;
  nextOta = `${app.versionName}-ota.${seq}`;
  bumped = true;
}

const summary = latestCommitSummary();
const oldLogs = Array.isArray(app.changelog) ? app.changelog.filter((s) => typeof s === "string" && s.trim()) : [];
const nextLogs = summary && !oldLogs.includes(summary) ? [summary, ...oldLogs].slice(0, 6) : oldLogs;

// 严格保持 versionName / versionCode / otaVersion / minNativeCode 顺序不变，兼容 build-ota.mjs 校验正则
const nextApp = {
  appName: app.appName,
  packageName: app.packageName,
  versionName: app.versionName,
  versionCode: app.versionCode,
  otaVersion: nextOta,
  minNativeCode: app.minNativeCode,
  minSdk: app.minSdk,
  targetSdk: app.targetSdk,
  ...(app.force === true ? { force: true } : {}),
  changelog: nextLogs
};

fs.writeFileSync(appPath, JSON.stringify(nextApp, null, 2) + "\n");
console.log(`✓ OTA 版本就绪：${nextOta}${bumped ? `（自动递增自 ${prevOta}）` : "（沿用手动指定版本）"}`);
if (summary) console.log(`· 更新摘要：${summary}`);
setOutput("skip", "false");
setOutput("ota_version", nextOta);
setOutput("version_name", app.versionName);
