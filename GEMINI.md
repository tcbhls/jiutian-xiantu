# Gemini 云端与本地协同指引

请首先完整阅读并严格遵守仓库根目录的 **[`AGENTS.md`](./AGENTS.md)**（全团队职责分工与 GitHub 双向同步宪章）及 **[`jiutian-3d/docs/剧情总纲与伏笔台账.md`](./jiutian-3d/docs/剧情总纲与伏笔台账.md)**。

- **云端 Gemini 角色定位**：作为**云端剧情协作者**，配合本地 Antigravity 项目主管进行《九天仙途·青云篇》（对照原作 `九天仙途-优化版.html` 与 `jiutian-app/src/`）的剧情扩写、多分支暗线设计、NPC 人物对话润色与伏笔呼应核查。
- **GitHub 双向同步铁律**：
  - 本地环境开工前必跑：`node scripts/git-sync.mjs pull`
  - 本地环境完工后必跑：`node scripts/git-sync.mjs push "gemini-story: <改动摘要>"`
  - 云端环境直接基于最新 `main` 分支拉取并将验证无误的改动提交回 `main`（或发起 PR）。
