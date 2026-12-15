# Gemini 云端与本地协同指引

请首先完整阅读并严格遵守仓库根目录的 **[`AGENTS.md`](./AGENTS.md)**（全团队职责分工与 GitHub 双向同步宪章）及 **[`jiutian-3d/docs/剧情总纲与伏笔台账.md`](./jiutian-3d/docs/剧情总纲与伏笔台账.md)**。

- **云端 Gemini 角色定位**：作为**云端剧情协作者**，配合本地 Antigravity 项目主管进行《九天仙途·青云篇》（对照原作 `九天仙途-优化版.html` 与 `jiutian-app/src/`）的剧情扩写、多分支暗线设计、NPC 人物对话润色与伏笔呼应核查。
- **GitHub 双向同步铁律**：
  - 本地环境开工前必跑：`node scripts/git-sync.mjs pull`
  - 本地环境完工后必跑：`node scripts/git-sync.mjs push "gemini-story: <改动摘要>"`
  - 云端环境直接基于最新 `main` 分支拉取并将验证无误的改动提交回 `main`（或发起 PR）。
- **手机端云端自动热更新约定（重要）**：
  - 仓库已启用 `.github/workflows/auto-ota.yml`：凡只改动 `jiutian-3d/src/` 或 `jiutian-3d/assets/` 并推至 `main`，GitHub Actions 会在约 1 分钟内**自动递增 `otaVersion`、打包 OTA、刷新 `jiutian-3d/version.json` 并发布至 GitHub Release**，手机打开游戏即弹出热更新。
  - **禁止手改 `jiutian-3d/version.json`**；且除非用户明确要求改动原生壳，**请勿修改 `jiutian-3d/android/**`**（改动原生 Java/Manifest 会触发安全门禁暂停云端纯 OTA，需本机签名出新 APK）。
