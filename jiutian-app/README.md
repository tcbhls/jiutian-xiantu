# 九天仙途 · 工程说明

单文件网页游戏 + 安卓 WebView 壳。源码按模块拆在 `src/`，用脚本合成单文件，再打进 APK。

## 常用命令

在本目录（`jiutian-app`）下执行：

| 目的 | 命令 | 产物 |
|---|---|---|
| 只构建网页 | `node build.mjs` | `dist/九天仙途.html`（浏览器直接打开） |
| 打安卓包 | `node build-apk.mjs` | `dist/九天仙途-v<版本>.apk` |
| 打包并装到手机 | `node build-apk.mjs --install` | 需手机开 USB 调试并连上电脑 |

改完任何 `src/` 下的文件，重新跑一次对应命令即可。构建时会先做语法检查，写坏了会直接报出是哪个文件。

## 目录

```
app.json                 应用名、包名、版本号（发新版改这里的 versionName 和 versionCode）
build.mjs                src/ → 单文件 HTML
build-apk.mjs            单文件 HTML → APK（aapt2 / javac / d8 / zipalign / apksigner）
src/
  index.template.html    页面骨架
  manifest.json          CSS / JS 的加载顺序；新增文件要登记到这里
  css/                   base、layout、game 为原版；polish-2.x 为后续美化
  js/data/               纯数据：境界、功法、地点、人物、事件、各类文本
  js/core/               状态、时间、事件调度、存档、主引擎
  js/systems/            修炼、战斗、秘境、历练、宗门、人物、情缘、炼制
  js/ui/                 各界面
  js/ext/                扩展包（不改原系统，靠包装挂上去，删掉即回滚）
android/app/src/main/    安卓壳：清单、MainActivity.java、图标
android/keystore/        签名密钥（务必备份，见下）
dist/                    构建产物
.toolchain/              便携 JDK 17 + Android SDK（约 700 MB，可删可重装）
```

## 想加内容，改哪里

| 想做的事 | 文件 |
|---|---|
| 加一条历练奇遇 | `src/js/ext/jt22-encounters.js` 末尾的 `E.push(...)`，照着已有条目写 |
| 加一种艳遇情境 | 同文件的 `EV` 数组；浓情档追加段写在 `src/js/data/explicit_text.js` 的 `yanyu` |
| 改 / 加闲情文本 | `src/js/data/leisure_text.js`（`byId` 是每人专属，`common` 是兜底） |
| 改合欢秘卷文本 | `src/js/data/hehuan_text.js`；浓情档正文在 `explicit_text.js` 的 `hehuan` |
| 加一项成就 | `src/js/ext/jt22-achievements.js` 的 `LIST` 加一行 |
| 调数值、加功法 / 地点 / 物品 | `src/js/data/` 下对应文件 |
| 改界面样式 | `src/css/polish-2.2.css`（或新建 `polish-2.3.css` 并登记到 manifest） |

文本里的 `{p}` 会被替换成她的名字。

## 情趣尺度

游戏内「更多 → 红尘情缘 → 情趣尺度」三档切换，默认「浓情」：

- 清水：只留开头，其余淡出
- 微醺：完整过程，措辞含蓄
- 浓情：追加 `explicit_text.js` 里的直白正文，原版自带的亲密文本也不再删节

## 安卓相关

- **装到手机**：把 `dist/` 下的 APK 传到手机点开安装（首次需允许“安装未知来源应用”）。
- **存档位置**：在应用自己的私有存储里。覆盖安装新版本不会丢；**卸载会清空**，卸载前先在游戏里「更多 → 存档管理」导出。
- **从浏览器版搬存档**：浏览器版里「存档管理 → 复制存档码」，到 App 的标题页「导入存档」粘贴。两边存档不互通。
- **签名密钥**：`android/keystore/jiutian.keystore`。以后每个版本都必须用它签名，手机才肯覆盖安装。丢了就只能卸载重装（存档会没），所以把这个文件另存一份。
- **返回键**：先关当前浮层 / 回上一页，退到主界面后连按两次才退出。
- **最低系统**：Android 7.0。很老的系统 WebView 上个别美化效果会缺失，不影响游玩。

## 重装工具链

`.toolchain/` 删掉后要重新准备（任选其一）：

1. 装 Android Studio，然后把 `build-apk.mjs` 开头的 `tc` 路径改成你的 JDK 与 SDK 位置；
2. 或手动下载便携版放回 `.toolchain/`：
   - JDK 17 解压为 `.toolchain/jdk-17.x/`
   - Android 命令行工具解压到 `.toolchain/sdk/cmdline-tools/latest/`，再用它安装 `platforms;android-34` 与 `build-tools;34.0.0`

注意本工程路径里带空格，SDK 自带的 `.bat` 脚本在这种路径下会失败，所以 `build-apk.mjs` 都是直接调 `java -jar` / `.exe`。
