# 青云角色重构 · 实拍与复现

| 图 | 如何核对 |
| --- | --- |
| [A · 原画与模型](A.png) | 上排是原审计图对应的 Flow 碧海三视图，左侧为右侧镜像。下排是同一模型正、背、右、左、斜上和垂直俯视。 |
| [B · 游戏镜头](B.png) | 45° 四向、一次步态的四个相位、持剑跑动的连续 F7–F10（每帧 1/60 秒）、齐天套四视角。 |
| [C · 青云镇与妖兽](C.png) | 吴瞎子、王屠户、顾青禾等角色，以及木傀儡和灰狼的正面、侧面与高角度视图。 |
| [D · 八套防具](D.png) | 每行一套，依次为正面、斜上、背面和持械。保留游戏内套装光效。 |
| [E · 其他角色](E.png) | 其余专属造型的正面、侧面与高角度视图。 |

所有 3D 格子均由游戏的 Three.js 渲染器绘制，拼版仅加标签。A、C、E 隔离场景背景和武器特效。主角前后使用同一对绑定 HairRoot 的飘带：带尾向外弯，使正面可见，背面间距比原画略宽。模型为平滑曲面，未将原画的像素阶梯黑框烘入贴图。

## 在 jiutian-3d 目录重建

先准备项目的 Node 依赖、Python 和 Blender 5.3。非默认安装位置可设 BLENDER_PATH、CHROME_PATH。正常出包使用已签入的 PNG；仅修改矢量绘图源时才需要安装 Pillow、resvg-py 并给出包脚本加 --paint。

```powershell
python -B tools/flow-to-3d-local.py --sample
node tools/v23-capture.mjs --only=AB --out=dist/sample-proof
```

样板只替换 dist 中的人形包。核对 A/B 后再导出正式资产、构建、拍摄与回归：

```powershell
python -B tools/flow-to-3d-local.py --full
node tools/v23-capture.mjs --all --fps
node tools/test-ziwei.mjs
node tools/test-ota.mjs
node tools/regression.mjs --mobile
```

要指定原稿，可向实拍脚本传入 --flow=目录，内含 front.png、back.png、side.png。未找到散图时从仓库的原审计图上排取样。

## 核对结果

- 对照 12def4d：原 96 个网格名称全部保留，新增 P_head_qingming、P_head_zhenhai、P_feet_bihai；不新增装备 ID。人形包 13.65 MiB，30 骨、8 条 60 Hz 动画。木傀儡沿用人形骨架；灰狼独立使用 16 骨四足包（0.55 MiB）。
- 出包时检查闭合边、绕序、退化面、权重、PNG、骨骼、动画名称与 16 MiB 上限。移动视口回归 2,798 项通过，控制台错误 0；紫微、OTA 回归通过。
- 本机 RTX 5060 Laptop、无头 Chrome 159、青云镇跑动、960×540，120 个 RAF 间隔均值折算 272.67 帧/秒，P95 为 6.7 毫秒。这是桌面短时测量，不能推断安卓真机持续帧率。
