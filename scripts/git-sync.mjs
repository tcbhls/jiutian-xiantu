#!/usr/bin/env node
// 跨 Agent 统一 GitHub 双向同步脚本（Antigravity 主管 / 隔壁美工 / Codex / 云端 Gemini 通用）
// 用法：
//   node scripts/git-sync.mjs pull                  —— 【开工前必跑】拉取 GitHub 云端最新代码（自动保护未提交改动并重编前端）
//   node scripts/git-sync.mjs push "role: 改动摘要"  —— 【完工后必跑】编译语法校验 -> 提交 -> Rebase 云端 -> 推送到 GitHub
//   node scripts/git-sync.mjs status                —— 查看本地与 GitHub 云端的差异状态

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const gameDir = path.join(root, "jiutian-3d");

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { cwd: root, encoding: "utf8", ...opts });
  return { ok: r.status === 0, status: r.status, out: (r.stdout || "").trim(), err: (r.stderr || "").trim() };
}

function must(cmd, args, label) {
  const r = run(cmd, args);
  if (!r.ok) {
    console.error(`✗ [${label}] 失败:\n${r.out}\n${r.err}`);
    process.exit(r.status || 1);
  }
  return r.out;
}

function verifyBuild() {
  const buildScript = path.join(gameDir, "build.mjs");
  if (!fs.existsSync(buildScript)) return;
  const r = spawnSync(process.execPath, [buildScript], { cwd: gameDir, encoding: "utf8" });
  if (r.status !== 0) {
    console.error(`✗ [编译门禁拦截] jiutian-3d/build.mjs 构建失败，请修复语法/导入错误后再同步 GitHub：\n${r.stdout || ""}\n${r.stderr || ""}`);
    process.exit(1);
  }
  console.log(`✓ ${r.stdout.trim()}`);
}

function checkSensitiveStaged() {
  const staged = must("git", ["diff", "--cached", "--name-only"], "检查暂存文件");
  if (!staged) return;
  const bad = staged.split(/\r?\n/).filter((f) => /\.(keystore|jks|p12|pem|key|apk)$/i.test(f) || /^\.env/i.test(path.basename(f)));
  if (bad.length) {
    run("git", ["reset", "HEAD", "--", ...bad]);
    console.error(`✗ [安全门禁拦截] 检测到敏感密钥或 APK 包被暂存，已自动取消暂存：${bad.join(", ")}`);
    process.exit(1);
  }
}

const [op = "status", ...rest] = process.argv.slice(2);

if (op === "status") {
  run("git", ["fetch", "origin", "main"]);
  const branch = must("git", ["status", "-sb"], "分支状态");
  console.log(branch);
  process.exit(0);
}

if (op === "pull") {
  console.log("⟳ 正在从 GitHub 云端 (origin/main) 同步最新变更到本地...");
  must("git", ["fetch", "origin", "main"], "拉取远端索引");
  const dirty = must("git", ["status", "--porcelain"], "检查工作区");
  if (dirty) {
    console.log("· 检测到本地有未提交改动，启用 --rebase --autostash 安全合并...");
    must("git", ["pull", "--rebase", "--autostash", "origin", "main"], "合并云端代码");
  } else {
    must("git", ["pull", "--rebase", "origin", "main"], "更新本地分支");
  }
  verifyBuild();
  const head = must("git", ["log", "-1", "--oneline"], "读取最新提交");
  console.log(`✓ 云端同步完成，当前最新节点：${head}`);
  process.exit(0);
}

if (op === "push") {
  const msg = rest.join(" ").trim() || `chore: sync workspace (${new Date().toISOString().slice(0, 16).replace("T", " ")})`;
  console.log("1/4 运行前端编译门禁校验...");
  verifyBuild();

  console.log("2/4 暂存并检查变更文件...");
  must("git", ["add", "-A"], "暂存修改");
  checkSensitiveStaged();

  const staged = must("git", ["diff", "--cached", "--name-only"], "读取暂存列表");
  if (staged) {
    must("git", ["commit", "-m", msg], "创建本地提交");
    console.log(`✓ 已提交 (${staged.split(/\r?\n/).length} 个文件): ${msg}`);
  } else {
    console.log("· 本地无新增文件改动，检查是否有待推送提交...");
  }

  console.log("3/4 先拉取合并 GitHub 云端最新提交 (防覆盖其他 Agent 改动)...");
  must("git", ["pull", "--rebase", "--autostash", "origin", "main"], "Rebase 云端最新提交");
  verifyBuild();

  console.log("4/4 推送至 GitHub (origin/main)...");
  must("git", ["push", "origin", "main"], "推送 GitHub");
  const head = must("git", ["log", "-1", "--oneline"], "读取最新提交");
  console.log(`✓ 已成功同步至 GitHub 云端：${head}`);
  process.exit(0);
}

console.error(`未知指令: ${op}（支持 pull | push "提交说明" | status）`);
process.exit(1);
