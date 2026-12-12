// 昼夜与日期：S.clock 是游戏内经过的秒数（与真实游玩时间同速流逝，打坐闭关时加速）。
// 一天 DAY_LEN 秒，分清晨 / 白昼 / 黄昏 / 夜晚四个时段；光照、天色、全屏色调随时段渐变，夜里灯笼更亮。
import { THREE } from "./gfx.js";

export const SEASONS = ["初春", "仲春", "暮春", "初夏", "仲夏", "季夏", "初秋", "仲秋", "暮秋", "初冬", "仲冬", "残冬"];

export const DAY_LEN = 480;                       // 一天 = 8 分钟
export const PHASES = [                           // [起点(一天的比例), 名称]
  [0.0, "清晨"], [0.12, "白昼"], [0.6, "黄昏"], [0.7, "夜晚"]
];
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** 当前日期与时段：{ day 第几日, f 一天中的比例 0..1, phase 时段名, night 0..1 夜色浓度, dusk 0..1 黄昏暖色 } */
export function timeOf(clock) {
  const d = clock / DAY_LEN, day = Math.floor(d) + 1, f = d - Math.floor(d);
  let phase = PHASES[0][1]; for (const [t, n] of PHASES) if (f >= t) phase = n;
  const night = Math.max(sstep(0.62, 0.72, f) * (1 - sstep(0.97, 1.0, f)), 1 - sstep(0.0, 0.07, f));
  const dusk = sstep(0.5, 0.62, f) * (1 - sstep(0.66, 0.74, f)) + (1 - sstep(0.03, 0.12, f)) * 0.6;
  return { day, f, phase, night, dusk };
}
/** 时刻 → clock：把时间推进到下一个指定时段的开头（例如歇息到天明、静候入夜） */
export function advanceTo(clock, phaseName) {
  const p = PHASES.find((x) => x[1] === phaseName); if (!p) return clock;
  const base = Math.floor(clock / DAY_LEN) * DAY_LEN, t = base + p[0] * DAY_LEN + 1;
  return t > clock + 1 ? t : t + DAY_LEN;
}

const _c = new THREE.Color(), _sky = new THREE.Color(), DAY_SUN = new THREE.Color(0xffe8c8), DUSK_SUN = new THREE.Color(0xff9a5a), MOON = new THREE.Color(0x8aa4ff);
const NIGHT_SKY = new THREE.Color(0x1c2438), DUSK_SKY = new THREE.Color(0xe8a888);
/** 按时段调整当前地图的光照与天色。base = 地图白天的天色 */
export function applySky(W, gfx, baseSky, tm) {
  const { night, dusk } = tm;
  if (W.sun) {
    W.sun.intensity = 2.4 * (1 - night * 0.78);
    _c.copy(DAY_SUN).lerp(DUSK_SUN, dusk).lerp(MOON, night); W.sun.color.copy(_c);
  }
  if (W.hemi) W.hemi.intensity = 1.5 * (1 - night * 0.55);
  _sky.set(baseSky).lerp(DUSK_SKY, dusk * 0.35).lerp(NIGHT_SKY, night * 0.9); gfx.scene.background.copy(_sky);
  const u = gfx.fsMat.uniforms.tint.value;
  u.set(1 + dusk * 0.06 - night * 0.36, 1 - dusk * 0.06 - night * 0.3, 1 - dusk * 0.14 - night * 0.06);
  if (W.lamps) for (const p of W.lamps) p.intensity = 4.2 * (1 + night * 1.3);
}
