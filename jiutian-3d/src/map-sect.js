// 地图 · 青云山外门（第二章）：云梯石阶 → 山门牌坊 → 外门广场（问剑台）→ 外门大殿；东有灵药圃、传功殿，西有弟子居所与试炼林；
// 大殿东侧小路穿过山脊上的结界通往后山剑冢。四周断崖，崖下云海，远处浮着群峰（七十二峰）。全部程序化建模。
import { THREE, VB, vcMat, glowMat, LAYER_FX } from "./gfx.js";
import { useEnv, rng, hash, lerp, clamp, sstep, vnoise, C, roof, house, lanternPost, hangLantern, barrel, crate, jar, pine, broad, bamboo, rock, tuft, flower, terrainMesh } from "./kit.js";

/* ---------- 地图要素 ---------- */
const BOUNDS = { x0: -30, x1: 30, z0: -62, z1: 26 };
export const SECT = {
  LAND: { x: 0, z: 21.5 },                                  // 云梯脚下（与青云镇往返的转场口）
  GATE: { x: 0, z: 10.5 },                                  // 山门牌坊
  PLAZA: { x0: -12.5, x1: 12.5, z0: -20.5, z1: 8 },
  ARENA: { x: 0, z: -7, r: 4.6, h: 0.5 },                   // 问剑台
  TERRACE: { x0: -10, x1: 10, z0: -33, z1: -21.5, h: 1.2 }, // 外门大殿台基
  HALL: { x: 0, z: -27.6 },
  LECTURE: { x: 15.5, z: -12 },                             // 传功殿
  GARDEN: { x0: 13, x1: 23, z0: -1, z1: 9 },                // 灵药圃
  FOREST: { x: -22, z: -27 },                               // 试炼林空地
  TOMB: { x: 0, z: -50, r: 9, h: 2.5 },                     // 后山剑冢
  BARRIER: { x: 11, z: -36.5 },                             // 后山结界
  CUSHION: { x: -8.5, z: -16.5 }                            // 静修蒲团（打坐点）
};
const S_ = SECT;
const BACKPATH = [[11, -18], [11.5, -33], [10.6, -41.5], [5, -44]];   // 大殿东侧上后山的小路
function segDist(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1; let t = ((px - ax) * dx + (pz - az) * dz) / l; t = clamp(t, 0, 1); return Math.hypot(px - ax - dx * t, pz - az - dz * t); }
const backDist = (x, z) => { let d = 1e9; for (let i = 0; i < BACKPATH.length - 1; i++) d = Math.min(d, segDist(x, z, BACKPATH[i][0], BACKPATH[i][1], BACKPATH[i + 1][0], BACKPATH[i + 1][1])); return d; };
const rectDist = (x, z, r) => Math.max(r.x0 - x, x - r.x1, r.z0 - z, z - r.z1);
const MAIN = { x0: -19.5, x1: 21.5, z0: -21.5, z1: 8 };     // 主平地（广场 + 两翼）

/* ---------- 地形 ---------- */
function southWalk(x, z) {                // 云梯与山脚平台：可走区域的权重
  const path = sstep(2.6, 2.0, Math.abs(x)) * sstep(23.4, 22.4, z);
  const land = sstep(3.8, 3.0, Math.hypot(x - S_.LAND.x, z - S_.LAND.z));
  const gate = sstep(6.5, 5.5, Math.abs(x)) * sstep(12.2, 11, z);
  return Math.max(path, land, gate);
}
export function terrainH(x, z) {
  let h = (vnoise(x * 0.1 + 3, z * 0.1) - 0.5) * 1.2 + (vnoise(x * 0.3, z * 0.3 + 7) - 0.5) * 0.3;
  h = lerp(h, 0, sstep(3, 0, rectDist(x, z, MAIN)));
  // 临崖论道亭观海台基压平（与主广场齐平）
  h = lerp(h, 0, sstep(4.2, 2.2, Math.hypot(x - 18.2, z + 20.2)));
  // 问剑台：抬高的石台，四周缓坡
  h = lerp(h, S_.ARENA.h, sstep(S_.ARENA.r + 0.9, S_.ARENA.r, Math.hypot(x - S_.ARENA.x, z - S_.ARENA.z)));
  // 大殿台基
  h = lerp(h, S_.TERRACE.h, sstep(1.6, 0, rectDist(x, z, S_.TERRACE)));
  // 后山山脊：挡住北面，只留东侧小路
  const ridge = sstep(-32.5, -35.5, z) * sstep(-45, -42, z) * (5.5 + vnoise(x * 0.4, z * 0.4) * 2);
  h += ridge;
  const bd = backDist(x, z), pathH = lerp(0, S_.TOMB.h, clamp((-18 - z) / 26, 0, 1));
  h = lerp(h, pathH, sstep(2.4, 1.3, bd) * sstep(-16, -19, z));
  // 后山荒废洞府凹谷石坪（连同洞南侧视野走廊一并平滑压平到后山小径同高，仅保留东北侧山崖做天然石窟靠山）
  const caveH = lerp(0, S_.TOMB.h, clamp((-18 - (-41.2)) / 26, 0, 1));
  h = lerp(h, caveH, sstep(4.6, 2.4, Math.hypot((x - 13.4) * 0.95, (z + 40.0) * 0.72)));
  // 剑冢石坪
  h = lerp(h, S_.TOMB.h, sstep(S_.TOMB.r + 2, S_.TOMB.r - 0.5, Math.hypot(x - S_.TOMB.x, z - S_.TOMB.z)));
  // 南面：山门以外是窄窄的云梯，两侧断崖
  if (z > 8.5) {
    const stairH = -3.2 * sstep(11, 19.5, z), cliff = -7 - (z - 9) * 0.25;
    h = lerp(h, lerp(cliff, stairH, southWalk(x, z)), sstep(8.5, 10.2, z));
  }
  // 四周断崖
  const out = Math.max(BOUNDS.x0 + 3.5 - x, x - BOUNDS.x1 + 3.5, BOUNDS.z0 + 3.5 - z, 0);
  h -= out * out * 0.7;
  return h;
}
export function groundH(x, z) { return terrainH(x, z); }
function blocked(x, z) { return terrainH(x, z) < -1.3 && !(z > 9 && southWalk(x, z) > 0.5); }       // 御剑也不能飞出崖外

/* ---------- 碰撞 ---------- */
const circles = [], boxes = [];
const addCircle = (x, z, r) => circles.push({ x, z, r });
const addBox = (x, z, w, d) => { const b = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 }; boxes.push(b); return b; };

/* ---------- 地表颜色 ---------- */
const P = { tile1: 0xb3ada2, tile2: 0xa39d92, tile3: 0xc4beb3, dark1: 0x5d5c66, dark2: 0x6c6b74, dark3: 0x4f4e58, soil: 0x7a5a3c, soil2: 0x6a4d33, moss: 0x5c8a4a };
function groundColor(x, z) {
  const h = terrainH(x, z), n = hash(Math.floor(x * 2), Math.floor(z * 2));
  if (h < -1.2 && !(z > 9 && southWalk(x, z) > 0.5)) { const band = Math.floor(-h * 0.5 + vnoise(x * 0.4, z * 0.4) * 1.6); return [C.rock2, C.rock, C.rock3, 0x86807a][((band % 4) + 4) % 4]; }
  if (h > 3.2 && Math.hypot(x - S_.TOMB.x, z - S_.TOMB.z) > S_.TOMB.r + 1) return n < 0.35 ? 0x5f7f55 : n < 0.7 ? C.rock : C.rock3;     // 山脊
  const dt = Math.hypot(x - S_.TOMB.x, z - S_.TOMB.z);
  if (dt < S_.TOMB.r + 0.3) return n < 0.08 ? 0x3f3e48 : ((Math.floor(x * 0.9) + Math.floor(z * 0.9)) & 1) ? P.dark1 : P.dark2;
  if (backDist(x, z) < 1.3 && z < -18) { const st = Math.floor(z * 1.6) & 1; return st ? C.stoneA : C.stoneB; }
  if (z > 10.8) { const st = Math.floor(z * 1.6) & 1; return st ? C.stoneA : C.stoneB; }                       // 云梯
  const da = Math.hypot(x - S_.ARENA.x, z - S_.ARENA.z);
  if (da < S_.ARENA.r + 0.1) { if (da > S_.ARENA.r - 0.45) return 0x8a3a2e; const ring = Math.floor(da / 0.9) % 2; return da < 0.5 ? C.gold : da < 0.95 ? 0x8a3a2e : ring ? P.tile3 : P.tile1; }
  if (rectDist(x, z, S_.TERRACE) < 0.2) return ((Math.floor(x * 0.8) + Math.floor(z * 0.8)) & 1) ? C.stoneC : P.tile3;
  if (x > S_.GARDEN.x0 && x < S_.GARDEN.x1 && z > S_.GARDEN.z0 && z < S_.GARDEN.z1) return (Math.floor(x * 1.2) & 1) ? P.soil : P.soil2;
  if (rectDist(x, z, S_.PLAZA) < 0) { const t = (Math.floor(x) + Math.floor(z)) & 1; return n < 0.06 ? P.tile3 : t ? P.tile1 : P.tile2; }
  if (rectDist(x, z, MAIN) < 0.5) return n < 0.5 ? C.dirt : C.dirt2;
  const g = vnoise(x * 0.23, z * 0.23) + n * 0.35;
  return g < 0.42 ? C.grassD : g < 0.7 ? P.moss : g < 0.98 ? C.grassB : C.grassA;
}

/* ---------- 构件 ---------- */
function stuckSword(vb, x, z, R, big = 1) {
  const y = groundH(x, z), rx = (R() - 0.5) * 0.65, rz = (R() - 0.5) * 0.65, ry = R() * 3.14;
  const steel = [0x8a8e96, 0x9aa0a8, 0x6e6a66, 0x7a5a48][Math.floor(R() * 4)];
  const len = (0.8 + R() * 0.5) * big;
  // 局部共轴拼装剑身+剑格+剑柄+剑首，再一次性刚体斜插地面，彻底消除倾斜剑柄脱节错位
  const sv = new VB()
    .box(0, len * 0.34, 0, 0.07 * big, len, 0.026 * big, steel)
    .box(0, len * 0.84, 0, 0.23 * big, 0.05 * big, 0.06 * big, 0x5a4a3a)
    .box(0, len * 0.98, 0, 0.046 * big, 0.24 * big, 0.046 * big, 0x3a2a20)
    .box(0, len * 1.11, 0, 0.072 * big, 0.038 * big, 0.054 * big, 0x5a4a3a);
  vb.add(sv, x, y, z, ry, rx, rz);
}
function farPeak(vb, x, z, s, R) {          // 云海里的远峰
  const base = -9.5; let y = base, r = 3.2 * s;
  for (let i = 0; i < 5; i++) { const hh = (2.6 + R() * 1.8) * s; vb.blob(x + (R() - 0.5) * s, y + hh / 2, z + (R() - 0.5) * s, r, [C.rock2, C.rock, C.rock3][i % 3], hh / r / 1.6); y += hh * 0.72; r *= 0.78; }
  for (let i = 0; i < 2 + Math.floor(R() * 3); i++) { const px = x + (R() - 0.5) * r * 1.2, pz = z + (R() - 0.5) * r * 1.2, py = y; vb.cyl(px, py + 0.5 * s, pz, 0.1 * s, 0.15 * s, 1 * s, C.trunkD, 5); vb.cone(px, py + 1.4 * s, pz, 0.8 * s, 1.4 * s, C.pineA, 6); vb.cone(px, py + 2.1 * s, pz, 0.55 * s, 1.1 * s, C.pineB, 6); }
  if (R() < 0.35) { vb.boxB(x, y, z, 1.4 * s, 1.0 * s, 1.4 * s, C.plaster); roof(vb, x, y + 1.0 * s, z, 1.4 * s, 1.4 * s, 3, C.roofA, C.roofB); }
}

/* ---------- 组装 ---------- */
export function buildSect(scene) {
  useEnv({ groundH, circles, boxes });
  const R = rng(20261203);
  const town = new VB(), nature = new VB(), glow = new VB(), small = new VB(), far = new VB(), lights = [];
  const W = { herbs: [], petals: [], smoke: [], motes: [], miasma: [], anim: [], labels: [] };
  scene.add(terrainMesh(BOUNDS.x0 - 9, BOUNDS.x1 + 9, BOUNDS.z0 - 9, BOUNDS.z1 + 9, 0.5, terrainH, groundColor));

  /* —— 云梯与山门 —— */
  for (let z = 11.2; z < 19.8; z += 0.62) { const y = groundH(0, z); town.boxB(0, y - 0.35, z, 4.4, 0.4, 0.66, Math.round(z / 0.62) % 2 ? C.stoneA : C.stoneB); }
  for (const sx of [-2.35, 2.35]) for (let z = 11.5; z < 20; z += 1.0) { const y = groundH(sx * 0.8, z); town.boxB(sx, y - 0.2, z, 0.18, 0.75, 1.02, 0xb9b2a6); town.boxB(sx, y + 0.55, z, 0.26, 0.1, 1.04, C.roofB); }
  boxes.push({ x0: -2.9, x1: -2.25, z0: 11, z1: 20.2 }, { x0: 2.25, x1: 2.9, z0: 11, z1: 20.2 });
  { const y = groundH(S_.LAND.x, S_.LAND.z); town.cyl(S_.LAND.x, y - 0.1, S_.LAND.z, 3.3, 3.4, 0.3, C.stoneC, 12); town.cyl(S_.LAND.x, y + 0.06, S_.LAND.z, 2.2, 2.2, 0.04, C.stoneA, 12);
    for (const [lx, lz] of [[-2.6, 19.4], [2.6, 19.4]]) lanternPost(town, glow, lights, lx, lz, 2.2);
    W.labels.push({ x: S_.LAND.x, z: S_.LAND.z + 1.5, y: y + 2.2, text: "云梯" }); }
  // 山门牌坊：四柱三间
  {
    const z = S_.GATE.z, y = 0;
    for (const px of [-3.6, -1.35, 1.35, 3.6]) { town.boxB(px, y, z, 0.42, 3.9, 0.42, C.red); town.boxB(px, y, z, 0.7, 0.55, 0.7, C.stoneB); town.boxB(px, y + 3.9, z, 0.5, 0.2, 0.5, C.woodD); addCircle(px, z, 0.36); }
    town.boxB(0, 3.15, z, 7.8, 0.28, 0.36, C.woodD); town.boxB(0, 3.6, z, 3.4, 0.24, 0.4, C.wood);
    town.boxB(0, 3.85, z + 0.22, 1.9, 0.62, 0.08, 0x223040); town.boxB(0, 3.9, z + 0.26, 1.7, 0.46, 0.06, C.gold);
    roof(town, 0, 4.1, z, 3.0, 0.9, 3, C.roofA, C.roofB); roof(town, -2.5, 3.6, z, 1.8, 0.8, 2, C.roofA, C.roofB, false); roof(town, 2.5, 3.6, z, 1.8, 0.8, 2, C.roofA, C.roofB, false);
    for (const sx of [-1, 1]) { hangLantern(town, glow, sx * 1.35, 2.7, z + 0.42); lights.push([sx * 1.35, 2.6, z + 0.7]); }
    W.labels.push({ x: 0, z: z + 0.5, y: 5.7, text: "青云宗" });
    // 门旁石狮（方块版）与旗幡
    for (const sx of [-4.9, 4.9]) { town.boxB(sx, 0, z + 0.6, 0.9, 0.5, 0.9, C.stoneB); town.boxB(sx, 0.5, z + 0.6, 0.6, 0.55, 0.75, C.stoneA); town.boxB(sx, 1.05, z + 0.85, 0.5, 0.45, 0.45, C.stoneC); addCircle(sx, z + 0.6, 0.6); }
    for (const sx of [-6.2, 6.2]) {
      town.boxB(sx, 0, z - 0.4, 0.12, 4.2, 0.12, C.woodD);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.8, 0.05), new THREE.MeshToonMaterial({ color: 0x3a6f9a }));
      flag.position.set(sx + Math.sign(sx) * 0.4, 3.1, z - 0.4); flag.castShadow = true; scene.add(flag); W.anim.push((t) => { flag.rotation.y = Math.sin(t * 1.4 + sx) * 0.3; });
      addCircle(sx, z - 0.4, 0.2);
    }
  }
  /* —— 外门广场与问剑台 —— */
  {
    const a = S_.ARENA, y = a.h;
    for (let i = 0; i < 32; i++) { const an = i / 32 * 6.283; if ([0, 1, 7].includes(i % 8)) continue; /* 东南西北四个缺口 */ const px = a.x + Math.cos(an) * (a.r - 0.2), pz = a.z + Math.sin(an) * (a.r - 0.2); town.boxB(px, y, pz, 0.36, 0.42, 0.36, i % 2 ? C.stoneC : C.stoneA); }
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const px = a.x + sx * (a.r + 0.6) * 0.72, pz = a.z + sz * (a.r + 0.6) * 0.72;
      town.boxB(px, groundH(px, pz), pz, 0.14, 3.6, 0.14, C.woodD); addCircle(px, pz, 0.18);
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.2, 0.04), new THREE.MeshToonMaterial({ color: sz > 0 ? 0xc2553f : 0xe8e2d0 }));
      f.position.set(px + sx * 0.3, groundH(px, pz) + 2.9, pz); scene.add(f); W.anim.push((t) => { f.rotation.y = Math.sin(t * 1.7 + px) * 0.35; });
    }
    W.labels.push({ x: a.x, z: a.z - a.r, y: 2.6, text: "问剑台" });
    // 广场灯柱与石灯
    for (const [lx, lz] of [[-7.5, 4.5], [7.5, 4.5], [-7.5, -15.5], [7.5, -15.5]]) lanternPost(town, glow, lights, lx, lz, 2.4);
    // 香炉
    { const x = 0, z = 3.2; town.cyl(x, 0.35, z, 0.55, 0.65, 0.7, 0x6a6058, 8); town.cyl(x, 0.75, z, 0.7, 0.55, 0.12, 0x5a5048, 8); for (const sx of [-0.45, 0.45]) town.box(x + sx, 0.95, z, 0.1, 0.35, 0.1, 0x5a5048); addCircle(x, z, 0.75); W.smoke.push([x, 1.1, z]); }
  }
  /* —— 外门大殿（台基上） —— */
  {
    const t = S_.TERRACE, y = t.h, x = S_.HALL.x, z = S_.HALL.z;
    for (let i = 0; i < 4; i++) town.boxB(x, i * 0.3 - 0.1, t.z1 + 1.2 - i * 0.35, 4.6, 0.3, 0.5, i % 2 ? C.stoneA : C.stoneC);           // 正面台阶
    for (let i = 0; i < 18; i++) { const px = t.x0 + 0.3 + i * (t.x1 - t.x0 - 0.6) / 17; if (Math.abs(px - x) < 2.6) continue; town.boxB(px, y, t.z1 - 0.2, 0.2, 0.55, 0.2, C.stoneC); }
    town.boxB((t.x0 + x - 2.6) / 2, y + 0.45, t.z1 - 0.2, (x - 2.6 - t.x0), 0.1, 0.16, C.stoneA); town.boxB((t.x1 + x + 2.6) / 2, y + 0.45, t.z1 - 0.2, (t.x1 - x - 2.6), 0.1, 0.16, C.stoneA);
    house(town, glow, x, z, 13, 7, { y, wallH: 3.3, windows: [-4.3, -2.2, 2.2, 4.3], layers: 3 });
    const y2 = y + 0.3 + 3.3 + 0.78;
    house(town, glow, x, z - 0.2, 8.6, 4.2, { y: y2 - 0.1, wallH: 1.5, windows: [-2.4, 0, 2.4], door: false, noBase: true, noCollide: true, layers: 5 });
    town.boxB(x, y + 3.15, z + 3.75, 3.0, 0.8, 0.12, 0x223040); town.boxB(x, y + 3.2, z + 3.8, 2.7, 0.6, 0.1, C.gold);
    for (const sx of [-2.2, 2.2]) { hangLantern(town, glow, x + sx, y + 2.35, z + 4.0); lights.push([x + sx, y + 2.4, z + 4.2]); }
    W.labels.push({ x, z: z + 4, y: y + 8.6, text: "外门大殿" });
    for (const sx of [-6.5, 6.5]) { const px = x + sx, pz = t.z1 - 1.6; town.cyl(px, y + 0.4, pz, 0.45, 0.5, 0.8, 0x6a6058, 8); town.cyl(px, y + 0.9, pz, 0.32, 0.45, 0.25, 0x5a5048, 8); addCircle(px, pz, 0.55); }
  }
  /* —— 传功殿（东）与东北临崖论道亭（错开传功殿大屋脊遮挡，直临东海云海） —— */
  { const { x, z } = S_.LECTURE; house(town, glow, x, z, 7, 5, { wallH: 2.6, windows: [-2, 2], layers: 4, roofA: 0x3a5f6f, roofB: 0x2f4f5d });
    town.boxB(x, 2.55, z + 2.62, 2.2, 0.55, 0.1, 0x223040); town.boxB(x, 2.6, z + 2.66, 1.9, 0.38, 0.08, C.gold);
    W.labels.push({ x, z: z + 2.6, y: 6.2, text: "传功殿" }); jar(town, x - 2.8, z + 3.1); jar(town, x + 2.8, z + 3.1, 0x5a6a6a);
    // 临崖重檐攒尖论道仙亭 + 汉白玉石栏 + 亭前临崖五行五色灵晶悟法古碑
    const px = 18.2, pz = -20.5;
    town.cyl(px, 0.09, pz, 2.55, 2.7, 0.18, C.stoneB, 8).cyl(px, 0.23, pz, 2.25, 2.35, 0.12, C.stoneC, 8);
    // 东、北临崖石栏与望柱
    for (const [bx, bz, bw, bd] of [[1.95, 0, 0.12, 2.2], [0, -1.95, 2.2, 0.12]]) {
      town.boxB(px + bx, 0.29, pz + bz, bw, 0.38, bd, C.stoneA).boxB(px + bx, 0.67, pz + bz, bw + 0.06, 0.08, bd + 0.06, C.stoneC);
    }
    for (const [dx, dz] of [[-1.45, -1.45], [1.45, -1.45], [-1.45, 1.45], [1.45, 1.45]]) {
      town.boxB(px + dx, 0.28, pz + dz, 0.34, 0.16, 0.34, C.stoneB)
        .cyl(px + dx, 1.65, pz + dz, 0.12, 0.13, 2.6, C.red, 8)
        .boxB(px + dx, 2.85, pz + dz, 0.28, 0.16, 0.28, C.woodD);
      addCircle(px + dx, pz + dz, 0.24);
    }
    town.boxB(px, 2.98, pz, 3.1, 0.16, 3.1, C.wood)
      .cyl(px, 0.42, pz, 0.46, 0.42, 0.26, C.stoneA, 8); // 亭心论道石案
    roof(town, px, 3.14, pz, 2.9, 2.9, 3, 0x3a5f6f, 0x2f4f5d, false);
    roof(town, px, 3.92, pz, 1.75, 1.75, 2, 0x456e80, 0x2f4f5d, false);
    town.cyl(px, 4.52, pz, 0.08, 0.18, 0.22, C.gold, 8).blob(px, 4.7, pz, 0.14, C.gold, 1.25); // 鎏金攒尖葫芦宝顶
    // 亭南东侧临崖碑台 · 五行悟法古碑（彻底移出亭檐遮挡，五色灵晶阵纹一览无余）
    const sx = px + 1.35, sz = pz + 1.95;
    town.boxB(sx, 0.08, sz, 1.32, 0.24, 0.62, C.stoneB).boxB(sx, 0.32, sz, 1.06, 0.14, 0.46, C.stoneC)
      .boxB(sx, 0.46, sz, 0.92, 1.42, 0.26, 0x56606a)
      ._push(new THREE.ConeGeometry(0.64, 0.36, 4).rotateY(Math.PI / 4), sx, 2.06, sz, 0x46505a);
    // 五行相生灵晶阵环（上火赤、右金白、左木翠、右下水蓝、左下土黄 + 中枢灵脉）
    glow.blob(sx, 1.56, sz + 0.14, 0.085, 0xff6230, 1)
      .blob(sx + 0.24, 1.26, sz + 0.14, 0.08, 0xf4f8ff, 1)
      .blob(sx - 0.24, 1.26, sz + 0.14, 0.08, 0x5ef09a, 1)
      .blob(sx + 0.16, 0.88, sz + 0.14, 0.08, 0x6ad4ff, 1)
      .blob(sx - 0.16, 0.88, sz + 0.14, 0.08, 0xffcf56, 1)
      .box(sx, 1.22, sz + 0.135, 0.065, 0.5, 0.02, 0x9be6ff);
    addCircle(sx, sz, 0.62); W.motes.push([sx, 0.6, sz]); W.labels.push({ x: px, z: pz + 1.4, y: 5.0, text: "论道亭" }); }
  /* —— 弟子居所（西）与西南演武淬体坪（远离广场灯柱，精雕镂空提手千斤石锁、三臂木人桩与重兵架） —— */
  { for (const [hx, hz] of [[-15.8, 2.2], [-15.8, -5.4], [-15.8, -13]]) { house(town, glow, hx, hz, 5, 3.6, { wallH: 2.1, windows: [1.4], doorX: -0.9, layers: 3, wall: hz < -10 ? C.plaster2 : C.plaster }); W.smoke.push([hx + 1.2, 4.2, hz - 0.8]); }
    W.labels.push({ x: -15.8, z: -3.4, y: 4.6, text: "弟子居所" });
    for (const [cx, cz] of [[-12.8, 6.5], [-12.4, -2.9]]) { crate(town, cx, cz, 0.6, 0.4); barrel(town, cx + 0.8, cz + 0.3, 0.85); }
    // 演武淬体坪（-10.1, 4.2）
    const mx = -10.1, mz = 4.2;
    town.boxB(mx, -0.02, mz, 4.6, 0.1, 3.9, C.stoneB).boxB(mx, 0.02, mz, 4.3, 0.08, 3.6, C.stoneA);
    // 大小两只真镂空横把千斤石锁（左大右中：梯形青石锁身 + 左右石立耳 + 中空铁横梁提把）
    for (const [dx, dz, sc] of [[-1.35, 0.85, 1.15], [-0.48, 0.92, 0.9]]) {
      const lx = mx + dx, lz = mz + dz;
      town.boxB(lx, 0.1, lz, 0.56 * sc, 0.16 * sc, 0.36 * sc, 0x6c6e74)
        .boxB(lx, 0.26 * sc, lz, 0.5 * sc, 0.22 * sc, 0.32 * sc, C.stoneA)
        .boxB(lx - 0.18 * sc, 0.46 * sc, lz, 0.11 * sc, 0.18 * sc, 0.24 * sc, C.stoneB)
        .boxB(lx + 0.18 * sc, 0.46 * sc, lz, 0.11 * sc, 0.18 * sc, 0.24 * sc, C.stoneB)
        .cyl(lx, 0.58 * sc, lz, 0.036 * sc, 0.036 * sc, 0.38 * sc, 0x3e424a, 6, 0, 0, Math.PI / 2);
      addCircle(lx, lz, 0.36 * sc);
    }
    // 两座三臂麻绳锻体木人桩（十字稳固青石底座 + 枣木桩身 + 双圈麻绳缠靶 + 三根交错横出桩手与扫堂桩腿）
    for (const [dx, dz, ry] of [[0.85, -0.55, -0.35], [1.72, 0.25, -0.65]]) {
      const wx = mx + dx, wz = mz + dz;
      town.boxB(wx, 0.08, wz, 0.68, 0.1, 0.22, C.stoneB, ry).boxB(wx, 0.08, wz, 0.22, 0.1, 0.68, C.stoneB, ry)
        .cyl(wx, 0.86, wz, 0.17, 0.19, 1.56, C.wood, 8)
        .cyl(wx, 1.08, wz, 0.195, 0.195, 0.38, 0xd4be92, 8).cyl(wx, 0.56, wz, 0.19, 0.19, 0.22, 0xc8b082, 8)
        .cyl(wx, 1.66, wz, 0.14, 0.17, 0.1, C.woodD, 8)
        .cyl(wx + Math.sin(ry - 0.32) * 0.26, 1.18, wz + Math.cos(ry - 0.32) * 0.26, 0.038, 0.046, 0.42, C.woodL, 6, Math.PI / 2, 0, -(ry - 0.32))
        .cyl(wx + Math.sin(ry + 0.32) * 0.26, 1.04, wz + Math.cos(ry + 0.32) * 0.26, 0.038, 0.046, 0.42, C.woodL, 6, Math.PI / 2, 0, -(ry + 0.32))
        .cyl(wx + Math.sin(ry) * 0.28, 0.48, wz + Math.cos(ry) * 0.28, 0.042, 0.05, 0.46, C.woodD, 6, Math.PI / 2 + 0.25, 0, -ry);
      addCircle(wx, wz, 0.34);
    }
    // 演武坪西北角补齐演武堂重兵架（陈列演武阔刀、红缨长枪、玄铁锏）
    {
      const rx = mx - 1.48, rz = mz - 1.38;
      town.boxB(rx - 0.56, 0.08, rz, 0.1, 1.18, 0.3, C.woodD).boxB(rx + 0.56, 0.08, rz, 0.1, 1.18, 0.3, C.woodD)
        .boxB(rx, 0.22, rz, 1.22, 0.09, 0.28, C.wood).boxB(rx, 0.88, rz - 0.09, 1.22, 0.09, 0.09, C.woodD);
      const saberS = new VB().box(0, 0.11, 0, 0.046, 0.22, 0.046, C.woodD).box(0, 0.23, 0, 0.19, 0.048, 0.06, C.gold).box(0, 0.69, 0, 0.12, 0.88, 0.035, 0xd8cec0);
      const spearS = new VB().cyl(0, 0.68, 0, 0.024, 0.026, 1.36, C.woodL, 6).box(0, 1.38, 0, 0.08, 0.08, 0.055, C.red).cone(0, 1.52, 0, 0.046, 0.22, 0xd8e2ec, 4);
      const maceS  = new VB().box(0, 0.11, 0, 0.042, 0.22, 0.042, C.woodD).box(0, 0.23, 0, 0.16, 0.045, 0.06, C.gold).box(0, 0.67, 0, 0.065, 0.84, 0.055, 0x525864);
      town.add(saberS, rx - 0.34, 0.31, rz + 0.065, 0, -0.08, 0.03)
        .add(spearS, rx, 0.31, rz + 0.065, 0, -0.08, 0)
        .add(maceS, rx + 0.34, 0.31, rz + 0.065, 0, -0.08, -0.03);
      addBox(rx, rz, 1.28, 0.42);
    }
    W.labels.push({ x: mx, z: mz + 1.5, y: 2.3, text: "演武坪" });
    // 静修蒲团（可打坐）
    { const { x, z } = S_.CUSHION; town.cyl(x, 0.06, z, 0.5, 0.55, 0.12, 0xa63a2a, 10); town.cyl(x, 0.13, z, 0.35, 0.35, 0.04, 0xe9b949, 10); W.motes.push([x, 0.3, z]); }
    broad(nature, -11.2, -18.4, 1.0, R, [C.peachB, C.peachA, C.peachC]); W.petals.push([-11.2, 3.0, -18.4]); }
  /* —— 灵药圃（东南） —— */
  {
    const g = S_.GARDEN;
    for (let x = g.x0; x <= g.x1; x += 0.9) { town.boxB(x, 0, g.z0, 0.1, 0.7, 0.1, C.woodD); town.boxB(x, 0, g.z1, 0.1, 0.7, 0.1, C.woodD); }
    for (let z = g.z0; z <= g.z1; z += 0.9) { if (Math.abs(z - 4) > 1.2) town.boxB(g.x0, 0, z, 0.1, 0.7, 0.1, C.woodD); town.boxB(g.x1, 0, z, 0.1, 0.7, 0.1, C.woodD); }
    town.boxB((g.x0 + g.x1) / 2, 0.45, g.z0, g.x1 - g.x0, 0.08, 0.06, C.wood); town.boxB((g.x0 + g.x1) / 2, 0.45, g.z1, g.x1 - g.x0, 0.08, 0.06, C.wood);
    town.boxB(g.x0, 0.45, (g.z0 + 2.8) / 2, 0.06, 0.08, 2.8 - g.z0, C.wood); town.boxB(g.x0, 0.45, (g.z1 + 5.2) / 2, 0.06, 0.08, g.z1 - 5.2, C.wood); town.boxB(g.x1, 0.45, (g.z0 + g.z1) / 2, 0.06, 0.08, g.z1 - g.z0, C.wood);
    boxes.push({ x0: g.x0 - 0.12, x1: g.x1 + 0.12, z0: g.z0 - 0.12, z1: g.z0 + 0.12 }, { x0: g.x0 - 0.12, x1: g.x1 + 0.12, z0: g.z1 - 0.12, z1: g.z1 + 0.12 }, { x0: g.x1 - 0.12, x1: g.x1 + 0.12, z0: g.z0, z1: g.z1 },
      { x0: g.x0 - 0.12, x1: g.x0 + 0.12, z0: g.z0, z1: 2.8 }, { x0: g.x0 - 0.12, x1: g.x0 + 0.12, z0: 5.2, z1: g.z1 });
    for (let x = g.x0 + 0.9; x < g.x1 - 0.5; x += 1.66) for (let z = g.z0 + 0.8; z < g.z1 - 0.5; z += 0.7) if (R() < 0.85) small.blob(x + (R() - 0.5) * 0.2, 0.18, z, 0.2 + R() * 0.08, R() < 0.5 ? 0x5fa24d : 0x74b356, 0.7);
    house(town, glow, 18.5, -4.6, 4.2, 3.0, { wallH: 1.9, windows: [1.1], doorX: -0.8, layers: 3, wall: C.plaster2 });
    W.labels.push({ x: 18, z: 4, y: 2.2, text: "灵药圃" });
    for (const [x, z] of [[15.2, 7.6], [19.6, 1.2], [21.6, 7.2]]) W.herbs.push({ x, z, kind: "red" });
    for (const [x, z, kind] of [[-18.6, -20.2, "iron"], [-24.4, -29.2, "iceiron"], [-18.4, -29.4, "iceiron"], [8.4, -42.6, "iceiron"]]) W.herbs.push({ x, z, kind });
  }
  /* —— 试炼林（西北）：竹林、松林与木桩空地 —— */
  {
    const f = S_.FOREST;
    for (const [px, pz] of [[-19.6, -25.2], [-24.2, -26.5], [-21.5, -30.6], [-23.4, -22.4], [-20.2, -21.8]]) {
      const y = groundH(px, pz); town.cyl(px, y + 0.6, pz, 0.16, 0.18, 1.2, C.woodL, 6); town.box(px, y + 0.95, pz, 0.7, 0.1, 0.1, C.woodD); town.cyl(px, y + 1.3, pz, 0.14, 0.14, 0.26, C.woodL, 6); addCircle(px, pz, 0.22);
    }
    W.labels.push({ x: f.x, z: f.z + 4, y: 2.4, text: "试炼林" });
  }
  /* —— 后山：结界与剑冢 —— */
  {
    const b = S_.BARRIER, y = groundH(b.x, b.z);
    const bw = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.2, 0.12), glowMat(0xb08aff, 0.38)); bw.position.set(b.x, y + 1.5, b.z); bw.layers.set(LAYER_FX); scene.add(bw);
    const runes = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.85, 8), glowMat(0xe0ccff, 0.8)); runes.position.set(b.x, y + 1.6, b.z + 0.08); runes.layers.set(LAYER_FX); scene.add(runes);
    for (const sx of [-1.95, 1.95]) { town.boxB(b.x + sx, y - 0.1, b.z, 0.4, 2.4, 0.4, C.stoneB); town.boxB(b.x + sx, y + 2.3, b.z, 0.55, 0.16, 0.55, C.stoneC); addCircle(b.x + sx, b.z, 0.35); }
    const box = addBox(b.x, b.z, 3.6, 0.5);
    W.barrier = { mesh: bw, runes, box };
    W.anim.push((t) => { if (!bw.visible) return; bw.material.opacity = 0.3 + Math.sin(t * 2.4) * 0.1; runes.rotation.z = t * 0.8; });
    W.labels.push({ x: b.x, z: b.z, y: y + 3.6, text: "后山禁地" });
    // 后山荒废洞府（失踪弟子林远遗迹：洞口朝西南面向镜头与小径，多面奇岩拱出幽深石窟 + 垂藤青苔 + 倾颓三足青铜残丹炉 + 石缝寒玉遗剑）
    {
      const cx = 14.3, cz = -41.2, cy = groundH(cx, cz);
      // 洞口朝南偏西（+z / -x）：后靠北山体 + 左右石窟门柱 + 拱顶横梁岩
      const backMtn = new THREE.IcosahedronGeometry(1.85, 0); backMtn.scale(1.25, 1.32, 0.95); backMtn.rotateY(-0.35);
      const pillL = new THREE.IcosahedronGeometry(0.95, 0); pillL.scale(0.82, 1.35, 0.85); pillL.rotateZ(0.14);
      const pillR = new THREE.IcosahedronGeometry(1.02, 0); pillR.scale(0.88, 1.35, 0.88); pillR.rotateZ(-0.16);
      const lintel = new THREE.IcosahedronGeometry(1.12, 0); lintel.scale(1.35, 0.52, 0.92); lintel.rotateY(-0.32);
      nature._push(backMtn, cx + 0.42, cy + 1.18, cz - 0.95, C.rock2)
        ._push(pillL, cx - 0.82, cy + 0.96, cz - 0.25, C.rock)
        ._push(pillR, cx + 0.98, cy + 0.96, cz + 0.32, C.rock3)
        ._push(lintel, cx + 0.08, cy + 2.02, cz + 0.02, C.rock)
        .blob(cx - 0.1, cy + 2.28, cz + 0.28, 0.45, 0x4f7a46, 0.45) // 洞檐荒苔与垂藤
        .box(cx - 0.34, cy + 1.65, cz + 0.42, 0.06, 0.58, 0.06, 0x4a7842, 0, 0, 0.08)
        .box(cx + 0.38, cy + 1.68, cz + 0.52, 0.05, 0.48, 0.05, 0x588a4c, 0, 0, -0.06)
        // 正向镜头敞开的幽深黑暗石洞内腔与洞前青石残阶
        .box(cx + 0.08, cy + 0.88, cz - 0.12, 1.38, 1.68, 0.56, 0x100e16, 0, -0.32, 0)
        .cyl(cx - 0.12, cy + 0.05, cz + 0.65, 0.85, 0.95, 0.1, C.stoneB, 7);
      // 洞前东南侧：倾颓的三足双耳残破青铜丹炉 + 西南侧：荒草旧蒲团与石缝斜插的【寒玉遗剑】
      const fx = cx + 0.82, fz = cz + 1.28;
      nature.blob(fx, cy + 0.38, fz, 0.35, 0x4e5c54, 0.86)
        .cyl(fx, cy + 0.62, fz, 0.25, 0.31, 0.14, 0x3e4a44, 8, 0.14, 0, 0.16)
        .cyl(fx - 0.18, cy + 0.12, fz - 0.14, 0.05, 0.04, 0.26, 0x36403c, 5)
        .cyl(fx + 0.2, cy + 0.12, fz - 0.1, 0.05, 0.04, 0.26, 0x36403c, 5)
        .cyl(fx, cy + 0.12, fz + 0.22, 0.05, 0.04, 0.26, 0x36403c, 5)
        .box(fx - 0.35, cy + 0.5, fz, 0.08, 0.22, 0.06, 0x5c6c62, 0, 0, 0.25)
        .box(fx + 0.35, cy + 0.45, fz, 0.08, 0.22, 0.06, 0x5c6c62, 0, 0, 0.1)
        .cyl(cx - 0.68, cy + 0.06, cz + 1.05, 0.36, 0.4, 0.1, 0x8a7450, 8);
      // 石缝共轴斜插的【寒玉剑】（冰蓝剑锋 + 冰晶剑格 + 玉剑柄一体刚体斜插，零错位）
      const sx = cx - 0.28, sz = cz + 0.78;
      const hanyuVB = new VB()
        .box(0, 0.34, 0, 0.076, 0.78, 0.03, 0xa8f4ff)
        .box(0, 0.74, 0, 0.26, 0.05, 0.056, 0xe8f4fc)
        .box(0, 0.87, 0, 0.046, 0.22, 0.046, 0xdce8f2)
        .box(0, 0.99, 0, 0.072, 0.038, 0.052, 0xe8f4fc);
      nature.add(hanyuVB, sx, cy + 0.08, sz, 0.2, 0.16, 0.26);
      glow.blob(sx - 0.04, cy + 0.5, sz + 0.02, 0.11, 0x8beeff, 1.6);
      addBox(cx + 0.35, cz - 0.75, 2.4, 1.7); addCircle(fx, fz, 0.45);
      W.motes.push([sx, cy + 0.45, sz]);
      W.labels.push({ x: cx, z: cz + 0.3, y: cy + 2.95, text: "荒废洞府" });
    }
    // 剑冢
    const tb = S_.TOMB, ty = tb.h;
    for (let i = 0; i < 34; i++) { const an = R() * 6.283, r = 2.2 + R() * (tb.r - 2.6), x = tb.x + Math.cos(an) * r, z = tb.z + Math.sin(an) * r; if (Math.hypot(x - 5, z + 44) < 2.2) continue; stuckSword(nature, x, z, R, 1.7); }
    // 断剑碑：中央北侧一柄巨剑
    { const x = tb.x, z = tb.z - 6.2; nature.boxB(x, ty, z, 2.6, 0.9, 1.6, P.dark3); nature.boxB(x, ty + 0.9, z, 1.9, 0.5, 1.2, P.dark1);
      nature.box(x, ty + 3.6, z, 0.55, 4.8, 0.14, 0x9aa0a8, 0, 0, 0.06); nature.box(x - 0.14, ty + 6.1, z, 0.3, 0.5, 0.14, 0x9aa0a8, 0, 0, 0.5);
      nature.box(x, ty + 1.45, z, 1.5, 0.22, 0.3, 0x5a4a3a); addBox(x, z, 2.7, 1.7); W.labels.push({ x, z: z + 1, y: ty + 7.2, text: "剑冢" }); }
    for (const [x, z] of [[-6.2, -53.5], [6.4, -53], [-7, -46.5]]) { nature.boxB(x, ty, z, 0.9, 1.5, 0.3, P.dark2); nature.boxB(x, ty + 1.5, z, 1.05, 0.14, 0.4, P.dark1); addBox(x, z, 0.9, 0.35); }
    W.miasma.push([tb.x, ty + 0.3, tb.z]);
    W.tombLight = [tb.x, ty + 2, tb.z - 5];
    for (let i = 0; i < 6; i++) { const an = i / 6 * 6.283 + 0.4, x = tb.x + Math.cos(an) * (tb.r + 0.8), z = tb.z + Math.sin(an) * (tb.r + 0.8); if (Math.hypot(x - 5, z + 44) < 3) continue; rock(nature, x, z, 0.7 + R() * 0.4, R); }
  }

  /* —— 植被 —— */
  const keep = (x, z) => rectDist(x, z, MAIN) < 1.2 || rectDist(x, z, S_.TERRACE) < 1.2 || backDist(x, z) < 2.4 || Math.hypot(x - S_.TOMB.x, z - S_.TOMB.z) < S_.TOMB.r + 0.6 ||
    Math.hypot(x - 18.4, z + 20.0) < 4.6 || (x > 10.2 && x < 20.5 && z > -44.8 && z < -34.2) || (z > 8.5 && southWalk(x, z) > 0.05) || Math.hypot(x - S_.FOREST.x, z - S_.FOREST.z) < 5.8 || Math.hypot(x - S_.BARRIER.x, z - S_.BARRIER.z) < 3;
  for (let i = 0; i < 640; i++) {
    const x = lerp(BOUNDS.x0 - 2, BOUNDS.x1 + 2, R()), z = lerp(BOUNDS.z0 - 2, BOUNDS.z1, R());
    if (keep(x, z)) continue; const h = terrainH(x, z); if (h < -1.2) continue;
    const forest = x < -18 && z < -9 && z > -45, k = R(), s = 0.85 + R() * 0.6;
    if (forest) { if (k < 0.45) bamboo(nature, x, z, R); else pine(nature, x, z, s, R); }
    else if (h > 3) { if (k < 0.75) pine(nature, x, z, s * 1.1, R); else rock(nature, x, z, 0.5 + R() * 0.6, R); }
    else if (k < 0.55) pine(nature, x, z, s, R); else if (k < 0.85) broad(nature, x, z, s, R); else broad(nature, x, z, s * 0.9, R, [C.peachB, C.peachA, C.peachC]);
  }
  for (let i = 0; i < 1100; i++) { const x = lerp(BOUNDS.x0, BOUNDS.x1, R()), z = lerp(BOUNDS.z0, 9, R()); const h = terrainH(x, z); if (rectDist(x, z, S_.PLAZA) < 0.5 || rectDist(x, z, S_.TERRACE) < 0.5 || h < -0.8 || h > 3.4 || Math.hypot(x - S_.TOMB.x, z - S_.TOMB.z) < S_.TOMB.r || (x > S_.GARDEN.x0 && x < S_.GARDEN.x1 && z > S_.GARDEN.z0 && z < S_.GARDEN.z1) || backDist(x, z) < 1.2) continue; R() < 0.8 ? tuft(small, x, z, R) : flower(small, x, z, R); }

  /* —— 云海与远峰 —— */
  {
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.MeshBasicMaterial({ color: 0xdce6f0 }));
    sea.rotation.x = -Math.PI / 2; sea.position.set(0, -9.6, -18); sea.layers.set(LAYER_FX); scene.add(sea);
    for (let i = 0; i < 16; i++) {
      const an = i / 16 * 6.283 + R() * 0.3, rx = 46 + R() * 22, rz = 64 + R() * 24;
      farPeak(far, Math.cos(an) * rx, -18 + Math.sin(an) * rz, 1.2 + R() * 1.4, R);
    }
    const cl = new VB();
    for (let i = 0; i < 90; i++) { const an = R() * 6.283, rr = 36 + R() * 40; cl.blob(Math.cos(an) * rr, -9 + R() * 2.4, -18 + Math.sin(an) * rr * 1.25, 2.5 + R() * 4, R() < 0.5 ? 0xffffff : 0xeaf1f7, 0.34); }
    const cm = new THREE.Mesh(cl.geo(), new THREE.MeshBasicMaterial({ vertexColors: true })); cm.layers.set(LAYER_FX); scene.add(cm);
    W.anim.push((t) => { cm.position.x = Math.sin(t * 0.03) * 3; cm.position.z = Math.cos(t * 0.021) * 2; });
  }

  const tm = town.mesh(), nm = nature.mesh(), sm = small.mesh(vcMat, false), fm = far.mesh(vcMat, false);
  scene.add(tm, nm, sm, fm);
  scene.add(new THREE.Mesh(glow.geo(), new THREE.MeshBasicMaterial({ vertexColors: true })));

  /* —— 灯光 —— */
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
  sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536);
  const sc = sun.shadow.camera; sc.left = -24; sc.right = 24; sc.top = 24; sc.bottom = -24; sc.near = 1; sc.far = 120; sun.shadow.bias = -0.002; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x7a7058, 1.55); scene.add(hemi);
  W.sun = sun; W.hemi = hemi; W.sunDir = new THREE.Vector3(-0.55, 0.62, 0.42).normalize();
  const lamps = W.lamps = lights.map(([x, y, z]) => { const p = new THREE.PointLight(0xffa64a, 4.2, 6.5, 1.8); p.position.set(x, y, z); return p; });
  lamps.sort((a, b) => a.position.distanceToSquared(new THREE.Vector3(0, 0, -4)) - b.position.distanceToSquared(new THREE.Vector3(0, 0, -4))).slice(0, 6).forEach((p) => scene.add(p));
  const tl = new THREE.PointLight(0x9a6aff, 6, 12, 1.5); tl.position.set(...W.tombLight); scene.add(tl); W.tombLamp = tl;
  W.anim.push((t) => { tl.intensity = 5 + Math.sin(t * 1.3) * 1.5; });

  W.altar = { x: S_.CUSHION.x, z: S_.CUSHION.z, r: 1 };
  W.portals = [{ x: S_.LAND.x, z: S_.LAND.z + 0.8, r: 1.9, to: "town", text: "下山 · 青云镇" }, { x: S_.FOREST.x - 4.2, z: S_.FOREST.z + 3.4, r: 1.6, dungeon: "puppet", text: "进入傀儡试炼窟" }];
  // 试炼窟入口：石门 + 光旋
  { const x = S_.FOREST.x - 4.2, z = S_.FOREST.z + 3.4, y = groundH(x, z), v = new VB(); v.boxB(x - 1.1, y, z - 0.3, 0.4, 2.4, 0.4, C.stoneB).boxB(x + 1.1, y, z - 0.3, 0.4, 2.4, 0.4, C.stoneB).boxB(x, y + 2.4, z - 0.3, 2.7, 0.35, 0.5, C.stoneA); scene.add(v.mesh());
    const sw = new THREE.Mesh(new THREE.CircleGeometry(0.95, 18), glowMat(0xd8b070, 0.55)); sw.position.set(x, y + 1.2, z - 0.3); sw.layers.set(LAYER_FX); scene.add(sw); W.anim.push((t) => { sw.material.opacity = 0.4 + Math.sin(t * 2.5) * 0.15; });
    circles.push({ x: x - 1.1, z: z - 0.3, r: 0.3 }, { x: x + 1.1, z: z - 0.3, r: 0.3 }); W.labels.push({ x, z, y: y + 3.2, text: "傀儡试炼窟" }); }
  return W;
}

export function zoneOf(x, z) {
  if (z > 11) return "云梯";
  if (Math.hypot(x - S_.TOMB.x, z - S_.TOMB.z) < S_.TOMB.r + 1) return "后山剑冢";
  if (z < -34 && backDist(x, z) < 3) return "后山小径";
  if (Math.hypot(x - S_.ARENA.x, z - S_.ARENA.z) < S_.ARENA.r + 0.3) return "问剑台";
  if (rectDist(x, z, S_.TERRACE) < 0.5) return "外门大殿";
  if (x > S_.GARDEN.x0 - 1 && z > S_.GARDEN.z0 - 6 && z < S_.GARDEN.z1 + 1) return "灵药圃";
  if (x < -19 && z < -9) return "试炼林";
  if (x < -13 && z > -16) return "弟子居所";
  if (Math.hypot(x - S_.LECTURE.x, z - S_.LECTURE.z) < 5.5) return "传功殿";
  if (z > 7.5) return "山门";
  return "外门广场";
}

export const sectMap = {
  id: "sect", name: "青云山 · 外门", sky: 0xcfe0ee, bounds: BOUNDS, circles, boxes,
  calm: ["云梯", "山门", "外门广场", "外门大殿", "弟子居所", "传功殿", "灵药圃"],
  groundH, zoneOf, blocked,
  spawn: { x: 0, z: 5.5, face: Math.PI },                       // 在山上倒下时，醒在山门内
  arrive: { x: S_.LAND.x, z: S_.LAND.z - 0.6, face: Math.PI },   // 从青云镇上山后出现在云梯脚下
  build() { const g = new THREE.Group(); const W = buildSect(g); W.group = g; return W; }
};
