# 九天仙途 · 青云篇 (`jiutian-xiantu`)

基于文字版仙侠原作（`九天仙途-优化版.html` / `jiutian-app`）改编重构的 **2.5D 国风像素开放世界动作修仙游戏**（Web + Android 原生 WebView APK）。

---

## 目录结构

- **`jiutian-3d/`** —— 2.5D 动作版主工程（Three.js + ESBuild + 零 Gradle 原生 APK 打包）
  - `src/`：核心前端源码（六大差异化普攻路线、18+ 门功法配招系统、开放世界暗线与衍生支线、如意金箍棒进化、内置天道调试台）
  - `assets/`：256×256 国风像素透明立绘、3D 特效贴图、矢量技能图标与像素字体
  - `docs/剧情总纲与伏笔台账.md`：**全项目唯一叙事基准与存档旗标字典（写剧情必查）**
  - `tools/`：Blender 3D 建模生成脚本与立绘处理工具链
- **`jiutian-app/`** & **`九天仙途-优化版.html`** —— 原作文字版对照工程（世界观、人物设定与后续章节参考基准）
- **`server/`** *(预留)* —— Codex 负责搭建的后端服务目录（账号、云存档、联机排行榜等）
- **`scripts/git-sync.mjs`** —— 跨 Agent 一键 GitHub 双向同步与编译门禁脚本
- **`AGENTS.md` / `GEMINI.md`** —— 跨 Agent 团队职责宪章与强制同步规则

---

## 多 Agent 协同分工与同步规范

本项目采用多 Agent 协同研发，详见 [`AGENTS.md`](./AGENTS.md)：

| 角色 | 负责方 | 核心职责 |
| :--- | :--- | :--- |
| **项目主管 / 主架构与剧情** | Antigravity 主对话区 | 主体架构、剧情续写、游戏文案、核心玩法与日常杂事统筹 |
| **云端剧情优化** | 云端 Gemini | 云端配合项目主管进行剧情打磨、多分支对话润色与伏笔优化 |
| **美术与特效** | Antigravity 隔壁美工对话区 | 3D 普攻/技能建模、骨骼动作、粒子特效、像素立绘与 UI 图标 |
| **后端搭建** | Codex | 后端服务架构、API 接口、数据库与云端同步服务 |

### 强制同步命令（任何 Agent 改前必拉、改后必推）

```powershell
# 1. 开工修改前：先将 GitHub 云端最新代码同步到本地（自动重编前端）
node scripts/git-sync.mjs pull

# 2. 修改验证后：编译校验并推送至 GitHub 云端
node scripts/git-sync.mjs push "lead: 改动说明"
```

---

## 本地快速调试与打包

```powershell
# 启动热监听开发服务器（源码保存即自动重编刷新，支持同一 Wi-Fi 手机浏览器免装 APK 直连）
node serve.mjs --watch

# 仅构建 2.5D 网页包
cd jiutian-3d && node build.mjs

# 打包签名 Android APK（需本地已配置 jiutian-app/.toolchain 与 keystore）
cd jiutian-3d && node build-apk.mjs
```
