#!/usr/bin/env node
// 一键发布 GitHub Release（自动构建/打包并上传 APK、OTA 热更包与 version.json）
// 用法：
//   node scripts/publish-release.mjs                       —— 完整发版：构建签名 APK + OTA ZIP + 同步 jiutian-3d/version.json 并上传 Release
//   node scripts/publish-release.mjs --ota-only            —— 纯前端热更：仅构建网页 + OTA ZIP + 更新 Release（保留已有 APK 资产不动）
//   node scripts/publish-release.mjs --ota-only --skip-build —— 跳过本地编译（供 CI 在已构建 dist/ 后直接发布）
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const REPO = "tcbhls/jiutian-xiantu";
const API = `https://api.github.com/repos/${REPO}`;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const gameDir = path.join(root, "jiutian-3d");
const distDir = path.join(gameDir, "dist");

const otaOnly = process.argv.includes("--ota-only");
const skipBuild = process.argv.includes("--skip-build");

/** 读取 GitHub 认证令牌（优先 GITHUB_TOKEN / GH_TOKEN，其次读取本机 git credential） */
function getToken() {
  const envToken = (process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "").trim();
  if (envToken) return envToken;
  const r = spawnSync("git", ["credential", "fill"], {
    input: "protocol=https\nhost=github.com\n\n",
    encoding: "utf8",
    cwd: root
  });
  if (r.status === 0 && r.stdout) {
    const line = r.stdout.split(/\r?\n/).find((l) => l.startsWith("password="));
    if (line) return line.slice("password=".length).trim();
  }
  throw new Error("未检测到 GITHUB_TOKEN，且 git credential fill 未返回有效凭据");
}

async function ghJson(token, url, opts = {}) {
  const res = await fetch(url, {
    ...opts,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "jiutian-xiantu-publisher",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(opts.headers || {})
    }
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const detail = typeof data === "object" && data?.message ? data.message : String(data).slice(0, 300);
    const err = new Error(`GitHub API ${res.status} (${url}): ${detail}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

/** 获取或创建对应版本的 GitHub Release，并刷新说明与最新状态 */
async function ensureRelease(token, tag, meta) {
  const title = `《九天仙途 · 青云篇》${tag} (${meta.otaVersion})`;
  const notes = [
    `### ✦ 版本信息`,
    `- **版本**：\`${meta.versionName}\`（\`versionCode: ${meta.versionCode}\` · \`minNativeCode: ${meta.minNativeCode}\`）`,
    `- **热更号**：\`${meta.otaVersion}\``,
    `- **OTA SHA-256**：\`${meta.otaSha256}\``,
    ``,
    `### ◇ 更新内容`,
    ...(meta.changelog || []).map((c) => `- ${c}`)
  ].join("\n");

  let rel = null;
  try {
    rel = await ghJson(token, `${API}/releases/tags/${encodeURIComponent(tag)}`);
    console.log(`· 命中既有 Release ${tag} (#${rel.id})，刷新发布说明...`);
    rel = await ghJson(token, `${API}/releases/${rel.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: title, body: notes, draft: false, prerelease: false, make_latest: "true" })
    });
  } catch (err) {
    if (err.status !== 404) throw err;
    console.log(`· 创建新 Release ${tag}...`);
    rel = await ghJson(token, `${API}/releases`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tag_name: tag,
        target_commitish: "main",
        name: title,
        body: notes,
        draft: false,
        prerelease: false,
        make_latest: "true"
      })
    });
  }
  return rel;
}

/** 覆盖上传单个 Release 资产（若已存在同名资产则先删除再传） */
async function uploadAsset(token, rel, filePath, assetName, contentType) {
  const existing = (rel.assets || []).find((a) => a.name === assetName);
  if (existing) {
    await ghJson(token, `${API}/releases/assets/${existing.id}`, { method: "DELETE" });
  }
  const uploadBase = rel.upload_url.replace(/\{[^}]*\}$/, "");
  const uploadUrl = `${uploadBase}?name=${encodeURIComponent(assetName)}`;
  const buf = fs.readFileSync(filePath);
  const res = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "jiutian-xiantu-publisher",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": contentType,
      "Content-Length": String(buf.length)
    },
    body: buf
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`上传资产 ${assetName} 失败 (${res.status}): ${txt.slice(0, 300)}`);
  }
  const uploaded = await res.json();
  console.log(`✓ 已上传资产 ${assetName} (${(buf.length / 1048576).toFixed(2)} MiB) → ${uploaded.browser_download_url}`);
}

/** 主动刷新 jsDelivr CDN 缓存（失败不阻断发版，纯加速） */
async function purgeCdn() {
  const url = "https://purge." + "jsdelivr.net/gh/tcbhls/jiutian-xiantu@main/jiutian-3d/version.json";
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
    console.log(`· 已请求刷新 CDN 清单缓存 (${r.status})`);
  } catch (err) {
    console.log(`· CDN 刷新跳过（不影响主源）：${err.message}`);
  }
}

/** 清理过旧的不可变 OTA 压缩包，仅保留最近 6 个防 Release 资产堆积 */
async function pruneOldOtas(token, rel, keepName) {
  const otas = (rel.assets || [])
    .filter((a) => /^jiutian-3d-ota-v.*\.zip$/i.test(a.name) && a.name !== keepName)
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
  for (const old of otas.slice(5)) {
    try {
      await ghJson(token, `${API}/releases/assets/${old.id}`, { method: "DELETE" });
      console.log(`· 清理历史旧热更包：${old.name}`);
    } catch {}
  }
}

async function main() {
  if (!skipBuild) {
    if (otaOnly) {
      console.log("1/3 构建前端网页产物...");
      execFileSync(process.execPath, [path.join(gameDir, "build.mjs")], { stdio: "inherit", cwd: gameDir });
    } else {
      console.log("1/3 编译并签名安卓 APK（含前端产物）...");
      execFileSync(process.execPath, [path.join(gameDir, "build-apk.mjs")], { stdio: "inherit", cwd: gameDir });
    }
    console.log("2/3 生成 OTA 热更包并同步 jiutian-3d/version.json...");
    execFileSync(process.execPath, [path.join(root, "scripts", "build-ota.mjs"), "--no-build", "--sync-manifest"], {
      stdio: "inherit",
      cwd: root
    });
  }

  const meta = JSON.parse(fs.readFileSync(path.join(distDir, "version.json"), "utf8"));
  const tag = `v${meta.versionName}`;
  const otaName = `jiutian-3d-ota-v${meta.otaVersion}.zip`;
  const apkName = `jiutian-3d-${tag}.apk`;
  const otaPath = path.join(distDir, otaName);
  const apkPath = path.join(distDir, apkName);
  const manifestPath = path.join(distDir, "version.json");

  if (!fs.existsSync(otaPath)) throw new Error(`缺少 OTA 压缩包：${otaPath}`);
  if (!otaOnly && !fs.existsSync(apkPath)) throw new Error(`缺少签名 APK：${apkPath}`);

  console.log(`3/3 发布至 GitHub Release ${tag} (${otaOnly ? "OTA 热更模式" : "完整双轨模式"})...`);
  const token = getToken();
  const rel = await ensureRelease(token, tag, meta);

  // 重新查询一次最新资产列表，避免删除过时 ID
  const freshRel = await ghJson(token, `${API}/releases/${rel.id}`);
  if (!otaOnly) {
    await uploadAsset(token, freshRel, apkPath, apkName, "application/vnd.android.package-archive");
  }
  await uploadAsset(token, freshRel, otaPath, otaName, "application/zip");
  await uploadAsset(token, freshRel, manifestPath, "version.json", "application/json");
  await pruneOldOtas(token, freshRel, otaName);
  await purgeCdn();

  console.log(`\n🎉 Release ${tag} 发布完成：${freshRel.html_url}`);
}

main().catch((err) => {
  console.error(`✗ 发版失败：${err.message}`);
  process.exit(1);
});
