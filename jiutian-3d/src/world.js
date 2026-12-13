import { disposeTree } from "./gfx.js";
// 世界门面：地图注册表 + 当前地图的地形 / 碰撞 / 区域查询。
// main.js、fx.js 只跟这里打交道；具体地图在 map-*.js。每张图首次进入时建模，仅缓存最近两张地图。
import { townMap } from "./map-town.js";
import { sectMap } from "./map-sect.js";
import { abodeMap } from "./map-abode.js";
import { penglaiMap } from "./map-penglai.js";
import { seaMap } from "./map-sea.js";
import { tianjiMap } from "./map-tianji.js";
import { tiangongMap } from "./map-tiangong.js";
import { moyuanMap } from "./map-moyuan.js";
import { huangshaMap } from "./map-huangsha.js";
import { abyssMap } from "./map-abyss.js";

export const MAPS = { town: townMap, abode:abodeMap, sect: sectMap, sea: seaMap, penglai: penglaiMap, abyss: abyssMap,
  tianji:tianjiMap, tiangong:tiangongMap, huangsha:huangshaMap, moyuan:moyuanMap };
let cur = townMap;
export const curMap = () => cur;

/** 切到某张地图：首次进入时建模并挂到 scene；返回该图的世界数据 W */
const recent = new Set();
export function enterMap(id, scene, onEvict) {
  recent.delete(id); recent.add(id);
  if (recent.size > 2) {
    const old = recent.values().next().value, map = MAPS[old];
    recent.delete(old); onEvict?.(old);
    disposeTree(map.W.group);
    map.circles.length = map.boxes.length = 0;
    map.W = null;
  }
  const m = MAPS[id] || townMap;
  if (!m.W) { m.W = m.build(); scene.add(m.W.group); }
  for (const k in MAPS) if (MAPS[k].W) MAPS[k].W.group.visible = MAPS[k] === m;
  cur = m;
  return m.W;
}

export function groundH(x, z) { return cur.groundH(x, z); }
/** 当前位置能不能落地（水面等） */
export function isBlocked(x, z) { return cur.blocked(x, z, false); }
export function zoneOf(x, z) { return cur.zoneOf(x, z); }

import { clamp } from "./runtime.js";
/** 把半径 r 的圆推离当前地图的所有障碍，并限制坡度 / 深水 */
export function resolveMove(pos, nx, nz, r, fly = false) {
  const B = cur.bounds;
  nx = clamp(nx, B.x0 + 1.2, B.x1 - 2.6); nz = clamp(nz, B.z0 + 1.2, B.z1 - 2.6);
  const h0 = cur.groundH(pos.x, pos.z);
  const bad = (x, z) => { const h = cur.groundH(x, z), d = Math.hypot(x - pos.x, z - pos.z) || 1e-6; return (h - h0) / d > (fly ? 3.5 : 1.7) || cur.blocked(x, z, fly); };
  if (bad(nx, nz)) {
    if (!bad(nx, pos.z)) nz = pos.z; else if (!bad(pos.x, nz)) nx = pos.x; else { nx = pos.x; nz = pos.z; }
  }
  for (let it = 0; it < 2; it++) {
    for (const c of cur.circles) { const dx = nx - c.x, dz = nz - c.z, d = Math.hypot(dx, dz), m = c.r + r; if (d < m && d > 1e-4) { nx = c.x + dx / d * m; nz = c.z + dz / d * m; } }
    for (const b of cur.boxes) {
      if (b.off) continue;                                  // 可开关的结界
      if (nx > b.x0 - r && nx < b.x1 + r && nz > b.z0 - r && nz < b.z1 + r) {
        const l = nx - (b.x0 - r), rr = (b.x1 + r) - nx, t = nz - (b.z0 - r), bt = (b.z1 + r) - nz, m = Math.min(l, rr, t, bt);
        if (m === l) nx = b.x0 - r; else if (m === rr) nx = b.x1 + r; else if (m === t) nz = b.z0 - r; else nz = b.z1 + r;
      }
    }
  }
  pos.x = nx; pos.z = nz;
}

export { ALTAR, CAMP, NGATE } from "./map-town.js";
