# 《九天仙途 · 青云篇》多 Agent 协同宪章与 GitHub 同步铁律

> **全宿主强制生效**：本文件对参与本项目的所有 AI Agent（**Antigravity 项目主管会话**、**Antigravity 美术会话**、**Codex 后端工程师**、**云端 Gemini 剧情协作者**、**Claude Code**）无条件生效。

---

## 一、 最高铁律：每次任务必做「先拉云端 · 改完即推」双向同步

本项目以 GitHub 远端仓库 **`https://github.com/tcbhls/jiutian-xiantu.git`**（默认分支 `main`）为跨本地多会话与云端 Gemini 的**唯一协同中枢**。**任何 Agent 对本项目进行任何代码、文案、美术或后端修改时，必须严格遵守以下两步闭环**：

1. **【开工前第一步 · 先拉取云端】**：在读取和修改任何项目文件之前，**必须先同步 GitHub 最新代码到本地**（防止覆盖云端 Gemini 或隔壁 Agent 刚刚提交的改动）：
   ```powershell
   node scripts/git-sync.mjs pull
   ```
2. **【完工收尾前 · 必推送云端】**：完成修改并通过构建验证后，在向用户输出最终回复前，**必须将改动提交并推送到 GitHub**（脚本内置 `jiutian-3d/build.mjs` 编译门禁与敏感文件拦截）：
   ```powershell
   node scripts/git-sync.mjs push "<角色前缀>: <简明中文改动摘要>"
   ```
   - 推荐角色前缀：`lead:`（项目主管/主架构剧情）、`gemini-story:`（云端 Gemini 剧情优化）、`art:`（美术建模特效立绘）、`backend:`（Codex 后端搭建）。
   - 若在纯云端网页环境（无本地 Node 终端，如 GitHub Web / 云端 Gemini PR），直接基于最新 `main` 分支拉取并提交 Commit / Merge 至 `main`。

---

## 二、 四大 Agent 团队职责划分与文件管辖边界

各 Agent 必须在自身职责边界内专注发力，涉及跨界接口变更时以**项目主管**维护的台账与存档契约为准，避免互相覆写踩踏：

| 角色定位 | 担当 Agent | 核心职责范围 | 主要管辖目录 / 文件 | 协作红线（严禁越界破坏） |
| :--- | :--- | :--- | :--- | :--- |
| **👑 项目主管 & 主架构/剧情总控** | **Antigravity 主对话区** | 1. 全项目总体架构、模块治理与跨 Agent 代码合并验收<br>2. 主线/支线/暗线剧情续写与游戏核心文案创作<br>3. 核心玩法机制（流派、功法、开放世界交互、数值）与日常综合杂活 | `jiutian-3d/docs/剧情总纲与伏笔台账.md`<br>`jiutian-3d/src/{main,equip,gongfa,open-world,ruyi,panels,sect,dev-panel}.js`<br>`scripts/` · 根配置文档 | 每次新增剧情旗标、任务或功法后，必须同步更新《剧情总纲与伏笔台账.md》 |
| **☁️ 云端剧情协作者** | **云端 Gemini** | 配合项目主管在云端进行剧情深度润色、支线/奇遇扩写、NPC 对话树打磨、伏笔呼应核查（贴合原作 `九天仙途-优化版.html` 仙侠韵味） | `jiutian-3d/docs/`<br>`jiutian-3d/src/{data,data-ch2,data-ch3,open-world}.js`（对话与任务文案段） | 新增/读取任何 `S.q` / `S.flags` / `GONGFA` 必须先查《剧情总纲与伏笔台账.md》字典；不改动 WebGL 渲染器与 3D Mesh 代码 |
| **🎨 美术与视觉总监** | **Antigravity 隔壁美工对话区** | 1. 角色/妖兽/神兵 3D 建模与骨骼动作精修<br>2. 普攻刀光、18+ 门功法 3D 实体建模与 Shader/粒子特效<br>3. 256×256 国风像素透明立绘与高清矢量技能/物品图标 | `jiutian-3d/src/{actors,fx,vfx-*,ruyi-meshes,gongfa-meshes,gongfa-vfx,portrait,pet-models}.js`<br>`jiutian-3d/assets/` · `jiutian-3d/tools/` | 严禁擅自更改 `S.gf`、`S.slots`、`GONGFA` ID、`EQUIP` ID 及剧情分支旗标逻辑；特效须挂 `LAYER_FX` 并妥善释放内存 |
| **⚙️ 核心系统与底层逻辑“后端”工程师** | **Codex (`ChatGPT.exe` / CLI)** | 1. 现有 `jiutian-3d/src/*.js` 游戏底层代码体检、性能优化、语法规范化与 Bug 修复<br>2. **特殊神兵系统（`src/special-weapons.js`）**：实装固定品级传世神兵的独特普攻连段、被动与器灵接管 `Q / E` 技能逻辑<br>3. 按项目主管剧情定稿实装新章节地图骨架、敌人 AI、战斗状态机与任务逻辑代码（及后续服务端搭建） | `jiutian-3d/src/{special-weapons,equip,gongfa,main,foe-ai,dungeon,map-*,data-*}.js`<br>`server/`（后续按需） | 实装剧情与旗标必须 100% 严格遵循 `jiutian-3d/docs/` 下的总纲台账与章节定稿；保持离线单机与 APK 100% 可玩，不破坏隔壁美工已精修的 Blender 建模与立绘资产 |

---

## 三、 核心工程与叙事不变量（全员必守）

1. **唯一叙事与存档字典基准**：动笔写任何剧情、对话、支线或新功法前，**必读 `jiutian-3d/docs/剧情总纲与伏笔台账.md`**（及原作对照 `九天仙途-优化版.html` / `jiutian-app/src/`），严禁吃书、重名覆盖 `S.flags` 或写成单线“一根筋”跑腿。
2. **战斗养成核心架构**：
   - **普通兵器定修行路线与差异化普攻**（剑4段 / 单刀与巨刀3段霸体 / 养剑葫4段剑指 / 灵杖与拂尘3段天象 / 体修5段拳肘肩腿 / 如意棒分阶伸缩），买白板武器不凭空白送未学功法；
   - **功法定主动神通（`Q / E / U`）**：严格区分「专器绑定功法（`reqWeapon`：剑法需持剑、刀法需持刀、剑葫需佩葫、御杖术需持杖/拂尘）」与「跨流派通用秘术（通用护体/音功/拳法/雷咒/医阵/身法）」；
   - **传世特殊神兵双轨制**：① 唯一可跨全图升级的成长本命神兵【如意金箍棒】（`w_ruyi`）；② **固定品级传世特殊神兵**（`SPECIAL_WEAPONS`：不可升级，如【黑鳞断岳刀】【青冥幽影剑】【碧海潮生剑】【无涯三十六剑匣】【沧溟龙魂杖】【镇海玄武拳铠】），每把皆拥有独立 `atkStyle` 独特普攻与器灵接管 `Q / E` 双专属技能（`U` 槽仍可自由配通用功法）。
3. **安全与仓库整洁红线**：
   - **严禁提交** `*.keystore` / `*.jks` 签名私钥、`.env*` 密钥、`.toolchain/` 编译工具链、`node_modules/`、`backups/` 及 `*.apk` 二进制大包。
   - 单模块源码保持精炼模块化（建议单文件 `< 800 行`），全中文注释，修改前端代码后务必跑 `node jiutian-3d/build.mjs` 确保零报错构建。
4. **手机端双轨自动发版纪律**：
   - **纯前端/剧情/美术改动**：直接推 `main` 即可触发 `.github/workflows/auto-ota.yml` 自动递增 `otaVersion`、更新 Release OTA 包与 `jiutian-3d/version.json`（手机 5 秒无感热更）；勿手工篡改 `jiutian-3d/version.json`。
   - **Android 原生壳改动（`jiutian-3d/android/**`）**：须同步递增 `app.json` 的 `versionName`、`versionCode`、`minNativeCode`，并在本机运行 `node scripts/publish-release.mjs` 编译同签名 APK 并上传 GitHub Release（手机端将自动弹出应用内下载覆盖安装）。
