// 默认身法表现委托至 movement-vfx.js 的分阶进化 3D 演出模块；同时保留 fx.movementVfx 外部钩子覆盖能力。
import { drawMovementVfx } from "./movement-vfx.js";

export function movementCue(payload) {
  drawMovementVfx(payload);
}
