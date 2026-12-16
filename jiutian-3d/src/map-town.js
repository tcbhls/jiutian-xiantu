// 地图 · 青云镇：镇子 + 镇外山野 + 观云灵台 + 南坡劫修营地 + 北山道（通往青云宗）。全部程序化建模（体素方块风格），无外部模型。
// 对外只导出 townMap（地图描述）与少量坐标常量；通用的移动碰撞在 world.js。
import { THREE, VB, vcMat, glowMat, LAYER_FX, getGfxStyle } from "./gfx.js";
import { useEnv, rng, hash, lerp, clamp, sstep, vnoise, C, roof, house, lanternPost, hangLantern, stall, barrel, crate, jar, wallSeg, pine, broad, bamboo, rock, tuft, flower } from "./kit.js";
import { getTerrainPixelMat, createPixelWaterMat } from "./pixel-tiles.js";
import { mountProp, loadTownPropsPack } from "./props3d.js";
export { rng };

/* ---------- 地图要素 ---------- */
export const BOUNDS = { x0: -30, x1: 30, z0: -17, z1: 70 };
export const TOWN = { x0: -15.5, x1: 15.5, z0: -13.5, z1: 13 };
export const ALTAR = { x: 15, z: 26, r: 3.2, h: 2.4 };
export const CAMP = { x: 0, z: 57, r: 8 };
export const NGATE = { x: -6, z: TOWN.z0 };            // 北山道小门
const streamZ = (x) => 42 + Math.sin(x * 0.18) * 1.6 + Math.sin(x * 0.07 + 1.3) * 1.1;
const BRIDGE = { x: 2, z: streamZ(2), w: 2.4, len: 6.4, y: 0.18 };
const PATHS = [
  [[0, 9], [0, 22]], [[0, 22], [-7, 25], [-15, 28]], [[0, 22], [7, 23.5], [12.5, 25.5]],
  [[0, 22], [1.5, 30], [2, BRIDGE.z - 3.2]], [[2, BRIDGE.z + 3.2], [1, 48.5], [0, 50]]
];
function segDist(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1; let t = ((px - ax) * dx + (pz - az) * dz) / l; t = clamp(t, 0, 1); return Math.hypot(px - ax - dx * t, pz - az - dz * t); }
function pathDist(x, z) { let d = 1e9; for (const p of PATHS) for (let i = 0; i < p.length - 1; i++) d = Math.min(d, segDist(x, z, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1])); return d; }
export function terrainH(x, z) {
  let h = (vnoise(x * 0.11, z * 0.11) - 0.5) * 1.5 + (vnoise(x * 0.31 + 9, z * 0.31) - 0.5) * 0.35;
  // 镇内与道路压平
  const inTown = sstep(2.5, 0, Math.max(TOWN.x0 - x, x - TOWN.x1, TOWN.z0 - z, z - TOWN.z1));
  h = lerp(h, 0, inTown);
  h = lerp(h, h * 0.25, sstep(3.2, 0.8, pathDist(x, z)));
  // 灵台小丘与西北猎户矿坪压平
  const da = Math.hypot(x - ALTAR.x, z - ALTAR.z);
  h += ALTAR.h * (1 - sstep(ALTAR.r, ALTAR.r + 6.5, da));
  h = lerp(h, ALTAR.h, sstep(ALTAR.r + 1.3, ALTAR.r + 0.2, da));
  h = lerp(h, 0.45, sstep(5.8, 2.2, Math.hypot(x + 20.5, z - 13.5)));
  // 营地压平
  h = lerp(h, 0.05, sstep(CAMP.r + 3, CAMP.r - 1, Math.hypot(x - CAMP.x, z - CAMP.z)));
  // 溪流
  const ds = Math.abs(z - streamZ(x));
  h = lerp(h, -0.75, sstep(2.4, 0.5, ds));
  // 四周山崖
  const outN = Math.max(BOUNDS.x0 + 3 - x, BOUNDS.z0 + 2.5 - z, 0);
  h += outN * outN * 0.42 + (outN > 0 ? vnoise(x * 0.5, z * 0.5) * outN * 0.5 : 0);
  const outS = Math.max(x - BOUNDS.x1 + 3, z - BOUNDS.z1 + 3, 0);
  h -= outS * outS * 0.5;
  return h;
}
const onBridge = (x, z) => Math.abs(x - BRIDGE.x) < BRIDGE.w / 2 && Math.abs(z - BRIDGE.z) < BRIDGE.len / 2;
export function groundH(x, z) { return onBridge(x, z) ? Math.max(BRIDGE.y, terrainH(x, z)) : terrainH(x, z); }
export const WATER_Y = -0.38;

/* ---------- 碰撞（本图专用，由 world.js 的通用 resolveMove 读取） ---------- */
const circles = [];          // {x,z,r}
const boxes = [];            // {x0,x1,z0,z1}
const addCircle = (x, z, r) => circles.push({ x, z, r });
const addBox = (x, z, w, d) => boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });

/* ---------- 地表 ---------- */
function groundColor(x, z) {
  const h = terrainH(x, z), n = hash(Math.floor(x * 2), Math.floor(z * 2));
  const inTown = x > TOWN.x0 && x < TOWN.x1 && z > TOWN.z0 && z < TOWN.z1;
  const out = Math.max(BOUNDS.x0 + 2 - x, BOUNDS.z0 + 1.5 - z), outS = Math.max(x - BOUNDS.x1 + 3, z - BOUNDS.z1 + 3);
  if (out > 0.6 || h > 4.2 || outS > 0.9) {
    const band = Math.floor(h * 0.55 + vnoise(x * 0.4, z * 0.4) * 1.6);
    if (h > 7 && n < 0.45) return 0x5f7f55;                       // 崖顶苔草
    return [C.rock2, C.rock, C.rock3, 0x86807a][((band % 4) + 4) % 4];
  }
  const ds = Math.abs(z - streamZ(x));
  if (ds < 1.9 && h < 0.1) return n < 0.5 ? C.sand : 0xbfae80;
  const da = Math.hypot(x - ALTAR.x, z - ALTAR.z);
  if (da < ALTAR.r + 0.3) { const ring = Math.floor(da / 0.8) % 2; return ring ? C.stoneC : C.stoneA; }
  if (inTown) {
    const plaza = Math.hypot(x, z - 1) < 8.2 || (Math.abs(x) < 2.2 && z > 0);
    if (plaza) { const t = (Math.floor(x) + Math.floor(z)) & 1; return n < 0.08 ? C.stoneC : t ? C.stoneA : C.stoneB; }
    return n < 0.5 ? C.dirt : C.dirt2;
  }
  const dc = Math.hypot(x - CAMP.x, z - CAMP.z);
  if (dc < CAMP.r - 0.5 + n * 1.2) return n < 0.5 ? C.camp : 0x7d694f;
  const pd = pathDist(x, z);
  if (pd < 1.05 + n * 0.7) return n < 0.5 ? C.dirt : C.dirt2;
  const g = vnoise(x * 0.23, z * 0.23) + n * 0.35;
  return g < 0.42 ? C.grassD : g < 0.7 ? C.grassB : g < 0.98 ? C.grassA : C.grassC;
}
function buildTerrain() {
  const cs = 0.5, x0 = BOUNDS.x0 - 9, x1 = BOUNDS.x1 + 9, z0 = BOUNDS.z0 - 9, z1 = BOUNDS.z1 + 9;
  const nx = Math.round((x1 - x0) / cs), nz = Math.round((z1 - z0) / cs);
  const pos = new Float32Array(nx * nz * 18), col = new Float32Array(nx * nz * 18), c = new THREE.Color();
  const H = new Float32Array((nx + 1) * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) H[j * (nx + 1) + i] = terrainH(x0 + i * cs, z0 + j * cs);
  let o = 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const xa = x0 + i * cs, xb = xa + cs, za = z0 + j * cs, zb = za + cs;
    const h00 = H[j * (nx + 1) + i], h10 = H[j * (nx + 1) + i + 1], h01 = H[(j + 1) * (nx + 1) + i], h11 = H[(j + 1) * (nx + 1) + i + 1];
    c.set(groundColor(xa + cs / 2, za + cs / 2));
    const v = [xa, h00, za, xa, h01, zb, xb, h10, za, xb, h10, za, xa, h01, zb, xb, h11, zb];
    for (let k = 0; k < 18; k++) pos[o + k] = v[k];
    for (let k = 0; k < 6; k++) { col[o + k * 3] = c.r; col[o + k * 3 + 1] = c.g; col[o + k * 3 + 2] = c.b; }
    o += 18;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, getTerrainPixelMat()); m.receiveShadow = true; m.castShadow = false;
  return m;
}

/* ---------- 组装 ---------- */
export function buildWorld(scene) {
  useEnv({ groundH, circles, boxes });
  const R = rng(20261202);
  const town = new VB(), nature = new VB(), glow = new VB(), small = new VB(), lights = [];
  const W = { herbs: [], petals: [], smoke: [], motes: [], anim: [], labels: [] };
  const hdProps = getGfxStyle() === "hd";
  if (hdProps) loadTownPropsPack().catch(() => {});

  scene.add(buildTerrain());

  /* —— 青云镇 —— */
  // 醉仙楼：两层，带挑台与招牌
  {
    const x = 0, z = -9.2, w = 9.6, d = 5.6;
    house(town, glow, x, z, w, d, { wallH: 2.5, windows: [-3.2, 3.2], layers: 2, roofA: C.roofRedA, roofB: C.roofRedB });
    // 二层
    const y2 = 0.3 + 2.5 + 0.52;
    town.boxB(x, y2, z + 0.1, w - 1.4, 0.14, d - 0.6, C.wood);
    for (let i = -4; i <= 4; i++) town.boxB(x + i * 0.95, y2 + 0.14, z + d / 2 - 0.25, 0.08, 0.5, 0.08, C.red);
    town.boxB(x, y2 + 0.6, z + d / 2 - 0.25, w - 1.4, 0.09, 0.12, C.red);
    house(town, glow, x, z - 0.3, w - 2.6, d - 1.8, { y: y2 - 0.16, wallH: 2.0, windows: [-2.2, 0, 2.2], door: false, noBase: true, noCollide: true, layers: 4, roofA: C.roofRedA, roofB: C.roofRedB, wall: C.plaster });
    // 招牌与灯笼
    town.boxB(x, 2.45, z + d / 2 + 0.18, 2.6, 0.7, 0.12, 0x2a1c14); town.boxB(x, 2.5, z + d / 2 + 0.22, 2.3, 0.5, 0.1, C.gold);
    town.boxB(x, 2.56, z + d / 2 + 0.26, 2.0, 0.34, 0.08, 0x2a1c14);
    for (const sx of [-1.9, 1.9]) { hangLantern(town, glow, x + sx, 1.95, z + d / 2 + 0.5); lights.push([x + sx, 2.0, z + d / 2 + 0.7]); town.box(x + sx, 2.62, z + d / 2 + 0.3, 0.08, 0.08, 0.5, C.woodD); }
    // 酒旗
    town.boxB(x + 5.4, 0, z + d / 2 + 0.6, 0.12, 3.6, 0.12, C.woodD);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.3, 0.8), new THREE.MeshToonMaterial({ color: C.cloth1 }));
    flag.position.set(x + 5.4, 2.9, z + d / 2 + 1.05); flag.castShadow = true; scene.add(flag); W.anim.push((t) => { flag.rotation.y = Math.sin(t * 1.7) * 0.35; flag.rotation.x = Math.sin(t * 2.3) * 0.08; });
    addCircle(x + 5.4, z + d / 2 + 0.6, 0.2);
    if (hdProps) {
      mountProp(scene, "Prop_Barrel", x - 5.6, 0, z + d / 2 + 0.5); addCircle(x - 5.6, z + d / 2 + 0.5, 0.32);
      mountProp(scene, "Prop_Barrel", x - 6.2, 0, z + d / 2 + 0.9, { scale: 0.85, ry: 0.7 }); addCircle(x - 6.2, z + d / 2 + 0.9, 0.32 * 0.85);
    } else {
      barrel(town, x - 5.6, z + d / 2 + 0.5); barrel(town, x - 6.2, z + d / 2 + 0.9, 0.85);
    }
    jar(town, x + 4.2, z + d / 2 + 0.6); jar(town, x + 3.7, z + d / 2 + 0.75, 0x7a5a48);
    W.labels.push({ x, z: z + d / 2 + 1, y: 6.4, text: "醉仙楼" });
    W.smoke.push([x - 3, 7.2, z - 1]);
  }
  // 豆腐坊（东）
  house(town, glow, 10.6, -4.5, 5.2, 4.2, { windows: [1.5], doorX: -0.9 });
  town.boxB(8.2, 0, -1.6, 1.3, 0.5, 1.3, C.stoneC); town.cyl(8.2, 0.62, -1.6, 0.6, 0.6, 0.26, C.stoneA, 10); town.box(8.75, 0.8, -1.6, 0.9, 0.08, 0.08, C.woodD); addCircle(8.2, -1.6, 0.8);
  if (hdProps) {
    mountProp(scene, "Prop_Crate", 12.6, 0, -1.7, { ry: 0.3, scale: 0.96 }); addCircle(12.6, -1.7, 0.7 * 0.55);
    mountProp(scene, "Prop_Crate", 13.2, 0, -1.2, { ry: 0.9, scale: 0.82 }); addCircle(13.2, -1.2, 0.6 * 0.55);
  } else {
    crate(town, 12.6, -1.7, 0.7, 0.3); crate(town, 13.2, -1.2, 0.6, 0.9);
  }
  W.smoke.push([11.8, 4.6, -5.2]);
  // 铁匠铺（西）：牛角铁砧与淬火桶、拱膛风箱锻铁炉、镂空百兵架与铁锤招牌
  house(town, glow, -10.6, -4.5, 5.2, 4.2, { windows: [-1.5], doorX: 0.9, wall: C.plaster2 });
  // 铁铺檐下铁锤幌子招牌
  town.box(-8.55, 2.38, -2.15, 0.08, 0.08, 0.55, C.woodD).box(-8.55, 2.04, -2.02, 0.52, 0.34, 0.07, 0x261c16).box(-8.55, 2.04, -1.98, 0.28, 0.14, 0.04, C.gold);
  // 牛角精钢铁砧（-11.1, -1.45）+ 砧面通红剑坯 + 铁箍淬火水桶（-11.95, -1.35）
  town.boxB(-11.1, 0, -1.45, 0.78, 0.2, 0.48, 0x3a3e46).boxB(-11.1, 0.2, -1.45, 0.5, 0.28, 0.34, 0x464b54)
    .boxB(-11.1, 0.48, -1.45, 0.88, 0.18, 0.42, 0x626a76)
    ._push(new THREE.ConeGeometry(0.14, 0.42, 6).rotateZ(-Math.PI / 2), -10.48, 0.57, -1.45, 0x626a76);
  glow.box(-11.05, 0.68, -1.45, 0.46, 0.035, 0.08, 0xff7828);
  addCircle(-11.0, -1.45, 0.62);
  town.cyl(-11.95, 0.32, -1.35, 0.28, 0.24, 0.64, C.wood, 8).cyl(-11.95, 0.5, -1.35, 0.295, 0.295, 0.055, 0x3a3e46, 8)
    .cyl(-11.95, 0.16, -1.35, 0.27, 0.27, 0.055, 0x3a3e46, 8).cyl(-11.95, 0.61, -1.35, 0.24, 0.24, 0.04, 0x3a6e8c, 8)
    .box(-11.85, 0.72, -1.35, 0.04, 0.52, 0.04, 0x464b54, 0, 0, -0.28);
  addCircle(-11.95, -1.35, 0.32);
  // 东侧拱膛锻铁熔炉（-7.35, -3.4）+ 红炽炭堆 + 砖石烟囱帽 + 侧置拉杆风箱
  town.boxB(-7.35, 0, -3.4, 1.5, 0.52, 1.35, C.stoneB)
    .boxB(-7.82, 0.52, -3.4, 0.36, 0.86, 1.25, C.stoneA).boxB(-6.88, 0.52, -3.4, 0.36, 0.86, 1.25, C.stoneA)
    .boxB(-7.35, 0.52, -3.82, 0.72, 0.86, 0.38, C.stoneB).boxB(-7.35, 1.18, -3.38, 1.44, 0.26, 1.28, C.stoneB)
    .boxB(-7.35, 1.14, -2.73, 0.82, 0.14, 0.12, C.redD)
    .boxB(-7.35, 1.44, -3.55, 0.72, 1.15, 0.72, C.stoneA).boxB(-7.35, 2.58, -3.55, 0.92, 0.14, 0.92, C.roofB);
  town.blob(-7.48, 0.62, -3.25, 0.18, 0x262220, 0.65).blob(-7.2, 0.62, -3.3, 0.17, 0x262220, 0.65);
  glow.blob(-7.35, 0.68, -3.18, 0.22, 0xff5a18, 0.6).box(-7.35, 0.62, -2.92, 0.56, 0.18, 0.22, 0xff8a2c);
  // 炉东木质风箱
  town.boxB(-6.32, 0.25, -3.4, 0.48, 0.42, 0.68, C.wood).boxB(-6.32, 0, -3.4, 0.4, 0.25, 0.56, C.stoneB)
    .box(-6.58, 0.46, -3.4, 0.26, 0.08, 0.08, 0x4a4e56).box(-6.32, 0.66, -2.95, 0.06, 0.06, 0.58, C.woodL, -0.22, 0, 0);
  lights.push([-7.35, 1.0, -2.4]); W.smoke.push([-7.35, 2.8, -3.55]); addBox(-7.15, -3.4, 2.15, 1.45);
  // 西侧镂空双柱百兵架（-12.85, -1.62：前移避开石墙基座，四件兵刃共轴立于 y=0.28 底板顶面并斜倚上梁，零穿底板零脱节）
  {
    const rx0 = -12.85, rz0 = -1.62;
    town.boxB(rx0 - 0.6, 0, rz0, 0.12, 1.28, 0.36, C.woodD).boxB(rx0 + 0.6, 0, rz0, 0.12, 1.28, 0.36, C.woodD)
      .boxB(rx0, 0.18, rz0, 1.32, 0.1, 0.34, C.wood).boxB(rx0, 0.92, rz0 - 0.1, 1.32, 0.09, 0.09, C.woodD);
    const saberR = new VB().box(0, 0.11, 0, 0.045, 0.22, 0.045, C.woodD).box(0, 0.23, 0, 0.18, 0.045, 0.06, C.gold).box(0, 0.69, 0, 0.11, 0.88, 0.032, 0xd8c8b0);
    const swordR = new VB().box(0, 0.11, 0, 0.04, 0.22, 0.04, C.woodD).box(0, 0.23, 0, 0.17, 0.042, 0.055, C.gold).box(0, 0.71, 0, 0.066, 0.92, 0.028, 0xcfe6f2);
    const spearR = new VB().cyl(0, 0.66, 0, 0.024, 0.026, 1.32, C.woodL, 6).box(0, 1.34, 0, 0.08, 0.08, 0.055, C.red).cone(0, 1.48, 0, 0.046, 0.22, 0xd8e2ec, 4);
    const hammerR = new VB().cyl(0, 0.42, 0, 0.026, 0.028, 0.84, C.woodL, 6).box(0, 0.88, 0, 0.22, 0.13, 0.13, 0x565c66);
    town.add(saberR, rx0 - 0.38, 0.28, rz0 + 0.075, 0, -0.09, 0.03)
      .add(swordR, rx0 - 0.13, 0.28, rz0 + 0.075, 0, -0.09, -0.02)
      .add(spearR, rx0 + 0.13, 0.28, rz0 + 0.075, 0, -0.09, 0.02)
      .add(hammerR, rx0 + 0.39, 0.28, rz0 + 0.075, 0, -0.09, -0.03);
    addBox(rx0, rz0, 1.38, 0.46);
  }
  W.labels.push({ x: -10.6, z: -2.1, y: 4.5, text: "王记铁铺" });

  // 醉仙楼西后巷半地下斜坡酒窖入口（-6.2, -7.2：完全避开醉仙楼与西北屋檐遮挡）
  {
    const cx = -6.2, cz = -7.2;
    town.boxB(cx, 0, cz - 0.72, 1.86, 0.68, 0.32, C.stoneB)
      .boxB(cx - 0.82, 0, cz, 0.24, 0.46, 1.48, C.stoneA).boxB(cx + 0.82, 0, cz, 0.24, 0.46, 1.48, C.stoneA)
      .boxB(cx, 0, cz + 0.76, 1.86, 0.14, 0.36, C.stoneC);
    // 斜坡对开双扇老木窖门 + 黑铁合页铆条 + 铜锁环 + 微敞门缝酒香暖火光
    town.box(cx - 0.36, 0.36, cz - 0.02, 0.66, 0.08, 1.44, C.wood, 0.28, 0, 0)
      .box(cx + 0.37, 0.37, cz - 0.02, 0.66, 0.08, 1.44, C.woodD, 0.28, 0, -0.03);
    for (const dz of [-0.42, 0.36]) {
      town.box(cx - 0.42, 0.41 - dz * 0.28, cz + dz, 0.56, 0.03, 0.09, 0x363a42, 0.28, 0, 0)
        .box(cx + 0.42, 0.41 - dz * 0.28, cz + dz, 0.56, 0.03, 0.09, 0x363a42, 0.28, 0, 0);
    }
    town.box(cx - 0.08, 0.33, cz + 0.24, 0.07, 0.05, 0.12, C.gold, 0.28, 0, 0).box(cx + 0.09, 0.33, cz + 0.24, 0.07, 0.05, 0.12, C.gold, 0.28, 0, 0);
    glow.box(cx + 0.005, 0.32, cz, 0.045, 0.07, 1.28, 0xffaa42, 0.28, 0, 0);
    jar(town, cx - 1.28, cz - 0.35); jar(town, cx - 1.15, cz + 0.35, 0x7a5240); jar(town, cx + 1.22, cz - 0.28);
    addBox(cx, cz - 0.05, 1.9, 1.65);
  }

  // 民居（西北小屋 & 东北黑石小院：无遮挡竹荫残棋局 + 镇眼太湖黑石假山）
  house(town, glow, -9.5, -10.6, 4.4, 3.4, { windows: [1.2], doorX: -0.8, layers: 3 });
  house(town, glow, 10.2, -10.8, 4.2, 3.2, { windows: [-1.1], doorX: 0.8, layers: 3, wall: C.plaster2 });
  {
    const qx = 5.9, qz = -9.5;
    town.cyl(qx, 0.03, qz, 1.52, 1.6, 0.06, C.stoneC, 10)
      .cyl(qx, 0.12, qz, 0.46, 0.56, 0.18, C.stoneB, 8).cyl(qx, 0.38, qz, 0.26, 0.3, 0.36, C.stoneA, 8)
      .cyl(qx, 0.61, qz, 0.66, 0.58, 0.12, C.stoneC, 8);
    // 暖玉棋盘格框 + 黑白龙蛇互锁残棋子 + 紫砂茶壶与青瓷茶盏
    town.box(qx, 0.68, qz, 0.66, 0.035, 0.66, 0x3a2c20).box(qx, 0.692, qz, 0.6, 0.03, 0.6, 0xe4d6b8);
    for (let k = -2; k <= 2; k++) {
      town.box(qx + k * 0.11, 0.708, qz, 0.012, 0.008, 0.54, 0x5c4a38)
        .box(qx, 0.708, qz + k * 0.11, 0.54, 0.008, 0.012, 0x5c4a38);
    }
    for (const [dx, dz] of [[-0.16, -0.12], [-0.06, -0.18], [0.08, -0.14], [0.16, -0.02], [0.12, 0.12], [-0.02, 0.16], [-0.15, 0.08], [0.02, -0.05]]) {
      town.cyl(qx + dx, 0.72, qz + dz, 0.03, 0.032, 0.024, 0x181a1e, 6); // 黑子锁链
    }
    for (const [dx, dz] of [[-0.08, -0.04], [0.0, 0.04], [0.08, 0.02], [-0.05, 0.08], [0.05, -0.09], [-0.14, -0.02]]) {
      town.cyl(qx + dx, 0.72, qz + dz, 0.03, 0.032, 0.024, 0xf6f4ee, 6); // 困局白龙
    }
    town.blob(qx - 0.42, 0.72, qz + 0.24, 0.065, 0x6e3628, 0.85).cyl(qx - 0.3, 0.7, qz + 0.32, 0.032, 0.026, 0.05, 0x9fc8be, 6);
    town.cyl(qx - 0.88, 0.22, qz, 0.24, 0.2, 0.44, C.stoneA, 8).cyl(qx - 0.88, 0.22, qz, 0.27, 0.27, 0.1, C.stoneC, 8);
    town.cyl(qx + 0.88, 0.22, qz, 0.24, 0.2, 0.44, C.stoneA, 8).cyl(qx + 0.88, 0.22, qz, 0.27, 0.27, 0.1, C.stoneC, 8);
    // 院北镇压南阵眼的太湖黑石三叠假山
    town.blob(qx + 0.35, 0.55, qz - 1.38, 0.44, 0x2a2e32, 1.35).blob(qx + 0.82, 0.38, qz - 1.32, 0.34, 0x363a40, 1.15).blob(qx + 0.55, 0.95, qz - 1.42, 0.26, 0x22262a, 1.3);
    addCircle(qx, qz, 0.72); addCircle(qx + 0.55, qz - 1.38, 0.62);
    W.labels.push({ x: qx + 0.6, z: qz - 0.8, y: 3.6, text: "黑石小院" });
  }

  // 西墙暗巷 · 鬼市货郎夜摊（-12.5, 2.2：白天仅留墙根古石台与竹篓，入夜自动铺开玄黑八卦摊、赌石原石与幽冥青火灯）
  {
    const gx = -12.55, gz = 2.2;
    town.boxB(gx - 0.55, 0, gz - 0.75, 0.72, 0.36, 0.62, C.stoneB);
    crate(town, gx - 0.62, gz + 0.85, 0.52, 0.4);
    const nightMkt = new THREE.Group();
    const mv = new VB()
      .boxB(gx + 0.18, 0.01, gz, 1.25, 0.04, 1.55, 0x1c1a24)
      .boxB(gx + 0.18, 0.02, gz, 1.12, 0.035, 1.42, 0x2e2438)
      .boxB(gx + 0.18, 0.05, gz, 0.52, 0.015, 0.52, C.gold, Math.PI / 4)
      // 摊上赌石盲盒原石堆、赤铜古刀匣与青铜博山炉
      .blob(gx + 0.05, 0.16, gz - 0.38, 0.16, 0x4e4c54, 0.85).blob(gx + 0.28, 0.14, gz - 0.46, 0.13, 0x5c5860, 0.8)
      .blob(gx - 0.02, 0.13, gz - 0.18, 0.12, 0x44424a, 0.85)
      .boxB(gx + 0.24, 0.05, gz + 0.32, 0.32, 0.12, 0.62, 0x4a2c1e).boxB(gx + 0.24, 0.16, gz + 0.32, 0.34, 0.03, 0.1, C.gold)
      .cyl(gx - 0.14, 0.14, gz + 0.44, 0.11, 0.09, 0.18, 0x4a5c54, 7)
      // 摊角竹挑幽冥鬼火灯杆
      .cyl(gx + 0.62, 0.88, gz - 0.68, 0.035, 0.045, 1.76, 0x3a2e22, 6)
      .box(gx + 0.44, 1.72, gz - 0.68, 0.44, 0.05, 0.05, 0x3a2e22)
      .box(gx + 0.26, 1.52, gz - 0.68, 0.22, 0.05, 0.22, 0x1c2420).box(gx + 0.26, 1.22, gz - 0.68, 0.22, 0.05, 0.22, 0x1c2420);
    nightMkt.add(mv.mesh());
    const mg = new VB()
      .box(gx + 0.26, 1.37, gz - 0.68, 0.26, 0.25, 0.26, 0x52ffbe)
      .blob(gx + 0.11, 0.19, gz - 0.34, 0.065, 0xc98aff, 1)
      .blob(gx - 0.02, 0.26, gz + 0.1, 0.075, 0xff6224, 1);
    const gmMkt = new THREE.Mesh(mg.geo(), new THREE.MeshBasicMaterial({ vertexColors: true }));
    nightMkt.add(gmMkt);
    const ghostRing = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.25, 14), glowMat(0x52ffbe, 0.55));
    ghostRing.rotation.x = -Math.PI / 2; ghostRing.position.set(gx + 0.26, 0.04, gz - 0.68); ghostRing.layers.set(LAYER_FX);
    nightMkt.add(ghostRing);
    nightMkt.visible = false;
    scene.add(nightMkt);
    W.anim.push((t) => {
      const on = !!(W.hemi && W.hemi.intensity < 1.09);
      nightMkt.visible = on;
      if (on) ghostRing.rotation.z = t * 0.9;
    });
  }
  // 茶摊与布摊 + 东街游历女卜者阿萤的临时小卦案与青碧卦幡
  if (hdProps) {
    mountProp(scene, "Prop_Stall", -6.6, groundH(-6.6, 4.6), 4.6); addBox(-6.6, 4.6, 2.4, 1.1);
    mountProp(scene, "Prop_Stall", 6.8, groundH(6.8, 7.6), 7.6, { tint: 0xffd6a8 }); addBox(6.8, 7.6, 2.4, 1.1);
  } else {
    stall(town, -6.6, 4.6, C.cloth2); stall(town, 6.8, 7.6, C.cloth3);
  }
  {
    const ax = 8.15, az = 9.05;
    town.boxB(ax, 0, az, 0.92, 0.56, 0.64, C.woodD)
      .boxB(ax, 0.56, az, 1.02, 0.06, 0.74, 0x2c786c)
      .boxB(ax, 0.61, az, 0.44, 0.02, 0.44, 0xf4ecda, Math.PI / 4)
      .cyl(ax - 0.24, 0.73, az + 0.06, 0.055, 0.05, 0.2, 0x9e3424, 8)
      .box(ax + 0.2, 0.64, az - 0.04, 0.24, 0.025, 0.16, 0xe8d8b0, 0, -0.25, 0)
      .cyl(ax + 0.56, 1.15, az - 0.28, 0.032, 0.04, 2.3, C.woodD, 6)
      .box(ax + 0.34, 2.22, az - 0.28, 0.48, 0.045, 0.045, C.woodD)
      .box(ax + 0.22, 1.72, az - 0.28, 0.36, 0.92, 0.025, 0xf4ecda)
      .box(ax + 0.22, 1.72, az - 0.265, 0.26, 0.76, 0.015, 0x2c786c);
    addBox(ax, az, 1.05, 0.76);
  }
  for (const [bx, bz] of [[-8.4, 6.2], [-5.2, 6.3]]) { town.boxB(bx, 0, bz, 1.5, 0.42, 0.34, C.woodL); addBox(bx, bz, 1.5, 0.4); }
  // 水井（v2.1 高清赛璐璐飞檐古水井亭，100% 保持原碰撞圆）
  if (hdProps) {
    mountProp(scene, "Prop_Well", 4.6, 0, 3.4);
  } else {
    town.cyl(4.6, 0.32, 3.4, 0.82, 0.86, 0.64, C.stoneA, 10); town.cyl(4.6, 0.66, 3.4, 0.6, 0.6, 0.06, 0x2c3e55, 10);
    for (const sx of [-0.75, 0.75]) town.boxB(4.6 + sx, 0, 3.4, 0.12, 1.9, 0.12, C.woodD);
    town.boxB(4.6, 1.85, 3.4, 1.9, 0.12, 0.16, C.woodD); roof(town, 4.6, 1.97, 3.4, 1.2, 0.7, 2, C.roofA, C.roofB, false);
  }
  addCircle(4.6, 3.4, 0.95);
  // 灯柱（v2.1 高清翘角宫灯柱，100% 保持原碰撞与灯光位置）
  for (const [lx, lz] of [[-3.2, 2.2], [3.2, -2.6], [-2.6, 9.6], [2.6, 9.6]]) {
    if (hdProps) {
      const ly = groundH(lx, lz);
      mountProp(scene, "Prop_LanternPost", lx, ly, lz);
      lights.push([lx, ly + 1.9, lz + 0.48]);
      addCircle(lx, lz, 0.22);
    } else {
      lanternPost(town, glow, lights, lx, lz);
    }
  }
  // 围墙与城门
  wallSeg(town, TOWN.x0, TOWN.z1, -2.6, TOWN.z1); wallSeg(town, 2.6, TOWN.z1, TOWN.x1, TOWN.z1);
  wallSeg(town, TOWN.x0, TOWN.z0, TOWN.x0, TOWN.z1); wallSeg(town, TOWN.x1, TOWN.z0, TOWN.x1, TOWN.z1);
  wallSeg(town, TOWN.x0, TOWN.z0, NGATE.x - 1.25, TOWN.z0); wallSeg(town, NGATE.x + 1.25, TOWN.z0, TOWN.x1, TOWN.z0);
  // 北山道小门：通往青云宗（第二章）
  {
    const gx = NGATE.x, gz = TOWN.z0;
    if (hdProps) {
      mountProp(scene, "Prop_NorthGate", gx, 0, gz);
    } else {
      for (const sx of [-1.05, 1.05]) { town.boxB(gx + sx, -0.3, gz, 0.5, 3.1, 0.8, C.red); town.boxB(gx + sx, -0.3, gz, 0.62, 0.5, 0.92, C.stoneB); }
      town.boxB(gx, 2.6, gz, 2.9, 0.3, 0.9, C.wood); town.boxB(gx, 2.15, gz + 0.46, 1.5, 0.4, 0.08, 0x2a1c14); town.boxB(gx, 2.2, gz + 0.5, 1.3, 0.28, 0.06, C.gold);
      roof(town, gx, 2.9, gz, 2.5, 0.9, 2, C.roofA, C.roofB);
    }
    for (let i = 0; i < 6; i++) { const z = gz - 0.7 - i * 0.62, y = Math.max(0, groundH(gx, z)) - 0.1; town.boxB(gx, y - 0.4, z, 1.7, 0.55, 0.66, i % 2 ? C.stoneA : C.stoneB); }
    addBox(gx, gz - 1.6, 2.2, 2.4);           // 门外是山坡，不让走进去，用“上山”按钮转场
    W.labels.push({ x: gx, z: gz + 0.5, y: 3.9, text: "北山道" });
  }
  // 青云镇南门大型曲线飞檐牌坊（100% 保持原双柱碰撞盒与灯笼光源）
  for (const sx of [-2.35, 2.35]) { addBox(sx, TOWN.z1, 1.0, 1.2); }
  if (hdProps) {
    mountProp(scene, "Prop_Archway", 0, 0, TOWN.z1);
    for (const sx of [-1.6, 1.6]) lights.push([sx, 2.6, TOWN.z1 + 0.9]);
  } else {
    for (const sx of [-2.35, 2.35]) { town.boxB(sx, -0.3, TOWN.z1, 0.9, 4.0, 1.1, C.red); town.boxB(sx, -0.3, TOWN.z1, 1.05, 0.6, 1.25, C.stoneB); }
    town.boxB(0, 3.5, TOWN.z1, 6.2, 0.4, 1.0, C.wood); town.boxB(0, 3.0, TOWN.z1 + 0.5, 2.4, 0.5, 0.1, 0x2a1c14); town.boxB(0, 3.06, TOWN.z1 + 0.54, 2.1, 0.36, 0.08, C.gold);
    roof(town, 0, 3.9, TOWN.z1, 5.6, 1.2, 3, C.roofA, C.roofB);
    for (const sx of [-1.6, 1.6]) { hangLantern(town, glow, sx, 2.75, TOWN.z1 + 0.62); lights.push([sx, 2.6, TOWN.z1 + 0.9]); }
  }
  W.labels.push({ x: 0, z: TOWN.z1 + 0.6, y: 5.6, text: "青云镇" });
  // 镇内桃树与树
  {
    const px = -4.2, pz = -2.4; broad(nature, px, pz, 1.05, R, [C.peachB, C.peachA, C.peachC]); W.petals.push([px, 3.2, pz]);
    town.cyl(px, 0.16, pz, 1.25, 1.3, 0.32, C.stoneA, 10);
    broad(nature, 12.6, 5.2, 1.0, R); pine(nature, -13.2, 8.6, 1.0, R); broad(nature, 13.3, 10.2, 0.9, R, [C.peachB, C.peachA, C.peachC]); W.petals.push([13.3, 3, 10.2]);
    pine(nature, -13.6, -11.6, 1.1, R); bamboo(nature, 7.6, -10.3, R); bamboo(nature, -14.1, -0.4, R);
  }

  /* —— 镇外探索地标：西北猎户矿棚、瀑布锁龙残碑、溪北遇袭药车、南坡试剑石 —— */
  {
    // 1. 西北猎户单坡原木山棚 + A字横梁绷绳狼皮晒架 + 矿石背篓与劈柴堆
    const hx = -21.8, hz = 13.2, hy = groundH(hx, hz);
    nature.boxB(hx, hy - 0.12, hz, 3.3, 0.16, 2.5, C.camp);
    for (const dx of [-1.42, 1.42]) {
      nature.cyl(hx + dx, hy + 1.05, hz + 0.95, 0.09, 0.11, 2.2, C.trunkD, 6)
        .cyl(hx + dx, hy + 0.85, hz - 0.95, 0.09, 0.11, 1.8, C.trunkD, 6)
        .box(hx + dx, hy + 1.92, hz, 0.11, 0.11, 2.35, C.woodD, -0.2, 0, 0);
    }
    nature.box(hx, hy + 2.12, hz + 0.95, 3.2, 0.12, 0.12, C.woodD).box(hx, hy + 1.72, hz - 0.95, 3.2, 0.12, 0.12, C.woodD);
    for (let i = -3; i <= 3; i++) {
      nature.box(hx + i * 0.46, hy + 2.02, hz, 0.42, 0.09, 2.55, i % 2 ? C.wood : C.woodL, -0.2, 0, 0);
    }
    // 棚檐悬挂风干腊肉条、矿石满筐与原木柴堆
    for (const sx of [-0.85, -0.55]) nature.box(hx + sx, hy + 1.62, hz + 0.82, 0.09, 0.42, 0.07, 0x9e3a2c, 0, 0, 0.06);
    nature.cyl(hx - 0.82, hy + 0.26, hz - 0.2, 0.34, 0.26, 0.52, 0x7a5c38, 7)
      .blob(hx - 0.88, hy + 0.54, hz - 0.22, 0.13, 0xb85234, 0.8).blob(hx - 0.72, hy + 0.52, hz - 0.14, 0.12, 0x626a76, 0.8);
    for (let r = 0; r < 3; r++) nature.cyl(hx + 0.92, hy + 0.12 + r * 0.13, hz - 0.45, 0.07, 0.075, 0.76, r % 2 ? C.trunk : C.trunkD, 6, 0, 0, Math.PI / 2);
    crate(nature, hx + 0.15, hz - 0.35, 0.58, 0.25); addBox(hx, hz, 2.9, 2.1);
    // A字斜撑晒狼皮架（-18.5, 11.5：正面朝向南偏东镜头，狼皮四肢轮廓分明）
    const px = -18.5, pz = 11.5, py = groundH(px, pz);
    for (const sx of [-0.82, 0.82]) {
      nature.cyl(px + sx, py + 0.82, pz, 0.06, 0.075, 1.72, C.trunkD, 6, -0.1, 0, 0)
        .cyl(px + sx, py + 0.48, pz - 0.34, 0.045, 0.055, 1.08, C.woodD, 5, 0.52, 0, 0);
    }
    nature.cyl(px, py + 1.56, pz - 0.08, 0.05, 0.05, 1.92, C.wood, 6, 0, 0, Math.PI / 2)
      .cyl(px, py + 0.32, pz + 0.04, 0.045, 0.045, 1.86, C.wood, 6, 0, 0, Math.PI / 2);
    // 绷紧麻绳与展开苍狼毛皮（背脊深灰、外缘棕褐、四爪皮角与垂尾）
    nature.box(px, py + 0.96, pz - 0.02, 0.92, 0.96, 0.045, 0x7c6248, -0.1, 0, 0)
      .box(px, py + 0.98, pz, 0.48, 0.86, 0.052, 0x4c4844, -0.1, 0, 0)
      .box(px - 0.52, py + 1.34, pz - 0.06, 0.38, 0.18, 0.04, 0x7c6248, -0.1, 0, 0.48)
      .box(px + 0.52, py + 1.34, pz - 0.06, 0.38, 0.18, 0.04, 0x7c6248, -0.1, 0, -0.48)
      .box(px - 0.5, py + 0.54, pz + 0.02, 0.36, 0.18, 0.04, 0x7c6248, -0.1, 0, -0.48)
      .box(px + 0.5, py + 0.54, pz + 0.02, 0.36, 0.18, 0.04, 0x7c6248, -0.1, 0, 0.48)
      .box(px, py + 0.36, pz + 0.04, 0.14, 0.26, 0.04, 0x4c4844, -0.1, 0, 0);
    addBox(px, pz, 1.75, 0.55);
    W.labels.push({ x: hx + 1.0, z: hz, y: hy + 3.0, text: "猎户矿棚" });

    // 2. 东岸瀑布旁 · 太古锁龙残碑（双层残破须弥莲座 + 斜断青石巨碑 + 交叉缠碑入地玄铁锁龙巨链 + 太古青金符阵）
    const sx = 21.5, sz = 36.8, sy = groundH(sx, sz);
    nature.boxB(sx, sy - 0.14, sz, 2.05, 0.32, 1.55, C.stoneB)
      .boxB(sx, sy + 0.18, sz, 1.56, 0.24, 1.15, C.stoneC)
      .box(sx - 0.72, sy + 0.32, sz + 0.46, 0.36, 0.18, 0.32, C.rock2, 0.2, 0.4, -0.25);
    // 斜断古碑主体与参差断顶
    nature.box(sx, sy + 1.24, sz, 0.98, 1.72, 0.34, C.stoneA, -0.04, 0.16, 0.04)
      .box(sx - 0.2, sy + 2.18, sz - 0.03, 0.54, 0.42, 0.32, C.stoneA, -0.04, 0.16, 0.24)
      .box(sx + 0.24, sy + 2.04, sz + 0.04, 0.34, 0.24, 0.3, C.stoneB, -0.04, 0.16, -0.32)
      .blob(sx - 0.36, sy + 0.58, sz + 0.18, 0.18, 0x4f7848, 0.55); // 青苔斑
    // 四道乌黑玄铁锁龙巨链交叉箍碑并钉入四角镇龙铁橛
    nature.box(sx, sy + 1.36, sz + 0.01, 1.12, 0.11, 0.42, 0x262830, -0.04, 0.16, 0.26)
      .box(sx, sy + 1.02, sz + 0.01, 1.12, 0.11, 0.42, 0x262830, -0.04, 0.16, -0.24);
    for (const [cx0, cz0, rx0, rz0] of [[-0.95, 0.68, 0.68, 0.72], [0.98, 0.62, 0.68, -0.74], [-0.92, -0.66, -0.68, 0.72], [0.92, -0.68, -0.68, -0.72]]) {
      nature.cyl(sx + cx0 * 0.56, sy + 0.66, sz + cz0 * 0.56, 0.048, 0.048, 1.38, 0x2a2d36, 6, rx0, 0, rz0)
        .cyl(sx + cx0, sy + 0.14, sz + cz0, 0.08, 0.06, 0.44, 0x1e2028, 6, rx0 * 0.25, 0, rz0 * 0.25)
        ._push(new THREE.TorusGeometry(0.09, 0.025, 5, 10), sx + cx0, sy + 0.34, sz + cz0, 0x3a3e48);
    }
    // 碑面三列太古青金锁龙篆纹
    glow.box(sx + 0.02, sy + 1.28, sz + 0.18, 0.09, 1.08, 0.03, 0x7fe8ff, -0.04, 0.16, 0.04)
      .box(sx - 0.2, sy + 1.18, sz + 0.15, 0.055, 0.74, 0.03, 0x56d8f2, -0.04, 0.16, 0.04)
      .box(sx + 0.24, sy + 1.22, sz + 0.21, 0.055, 0.68, 0.03, 0x56d8f2, -0.04, 0.16, 0.04);
    W.motes.push([sx, sy + 0.5, sz]);
    addCircle(sx, sz, 1.08); W.labels.push({ x: sx, z: sz, y: sy + 2.85, text: "锁龙残碑" });
    // 锁龙寒潭水畔 · 定海神铁镇眼涟漪与西北矿脉深处赤火岩缝微芒
    {
      const rx0 = 19.8, rz0 = 40.0;
      const rRing = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.58, 18), glowMat(0xffd866, 0.55));
      rRing.rotation.x = -Math.PI / 2; rRing.position.set(rx0, WATER_Y + 0.04, rz0); rRing.layers.set(LAYER_FX);
      scene.add(rRing);
      W.anim.push((t) => { rRing.scale.setScalar(0.92 + Math.sin(t * 2.6) * 0.14); rRing.material.opacity = 0.38 + Math.sin(t * 2.6) * 0.2; });
      const fx0 = -23.6, fz0 = 15.6, fy0 = groundH(fx0, fz0);
      nature.blob(fx0, fy0 + 0.22, fz0, 0.42, C.rock2, 0.65).blob(fx0 + 0.28, fy0 + 0.18, fz0 - 0.2, 0.3, C.rock, 0.6);
      glow.blob(fx0 + 0.05, fy0 + 0.28, fz0 + 0.06, 0.14, 0xff7824, 0.9);
    }

    // 3. 溪北岔路 · 遇袭侧翻宗门药车（栅栏木车厢 + 折断双车辕 + 十字辐条双车轮 + 散落草药麻包/染泥暗账/断箭）
    const cx = 8.2, cz = 29.5, cy = groundH(cx, cz);
    // 侧翻车厢底板与两侧护栏
    nature.box(cx, cy + 0.44, cz, 1.72, 0.12, 1.12, C.wood, 0.52, 0.32, 0.62)
      .box(cx - 0.22, cy + 0.78, cz + 0.18, 1.68, 0.46, 0.09, C.woodL, 0.52, 0.32, 0.62)
      .box(cx + 0.24, cy + 0.18, cz - 0.22, 1.68, 0.46, 0.09, C.woodD, 0.52, 0.32, 0.62);
    // 双车辕（一根完整斜插泥地，一根半途折断）
    nature.cyl(cx - 1.08, cy + 0.24, cz + 0.58, 0.045, 0.055, 1.45, C.woodD, 6, 0.25, 0.32, 1.38)
      .cyl(cx - 0.72, cy + 0.48, cz + 0.92, 0.042, 0.055, 0.78, C.woodD, 6, 0.42, 0.2, 1.15)
      .cyl(cx - 1.35, cy + 0.06, cz + 1.15, 0.04, 0.045, 0.62, C.wood, 6, 0.1, 0.7, 1.48);
    // 上方朝天悬空大车轮（局部 XY 共面拼装轮圈+轮毂+米字轮辐+下延短轴，整体悬于侧翻护栏外上方，零穿护栏与断箭）
    const upWheel = new VB()
      ._push(new THREE.TorusGeometry(0.46, 0.06, 6, 16), 0, 0, 0, C.woodD)
      .cyl(0, 0, 0, 0.11, 0.11, 0.16, 0x3a3a42, 8, Math.PI / 2, 0, 0)
      .cyl(0, 0, -0.15, 0.048, 0.048, 0.24, 0x2e2e36, 6, Math.PI / 2, 0, 0)
      .box(0, 0, 0, 0.86, 0.052, 0.052, C.woodL)
      .box(0, 0, 0, 0.052, 0.86, 0.052, C.woodL)
      .box(0, 0, 0, 0.86, 0.044, 0.044, C.wood, 0, 0, Math.PI / 4)
      .box(0, 0, 0, 0.044, 0.86, 0.044, C.wood, 0, 0, Math.PI / 4);
    nature.add(upWheel, cx - 0.42, cy + 1.12, cz + 0.36, 0.32, 1.25, 0.62)
      ._push(new THREE.TorusGeometry(0.44, 0.058, 6, 12).rotateX(Math.PI / 2), cx + 0.32, cy + 0.08, cz - 0.35, C.woodD);
    // 倾洒草药麻包、绿药草束、染泥白纸账页与插在车厢右前板上的劫修断箭（避开车轮）
    nature.blob(cx + 0.92, cy + 0.18, cz + 0.52, 0.24, 0xc8b48e, 0.72).blob(cx + 0.68, cy + 0.15, cz + 0.76, 0.2, 0xb8a27c, 0.68)
      .blob(cx + 0.82, cy + 0.26, cz + 0.64, 0.12, 0x5fb866, 0.55)
      .box(cx + 0.36, cy + 0.04, cz + 0.96, 0.28, 0.02, 0.22, 0xf2ead6, 0, 0.42, 0)
      .box(cx + 0.32, cy + 0.72, cz - 0.14, 0.028, 0.54, 0.028, 0x2c2622, -0.25, 0, -0.38)
      .box(cx + 0.42, cy + 0.94, cz - 0.2, 0.08, 0.1, 0.02, 0xb8382c, -0.25, 0, -0.38);
    jar(nature, cx - 1.15, cz - 0.42, 0x7a5a48); addCircle(cx, cz, 1.15);

    // 4. 南坡林间 · 古松试剑奇岩（彻底废除正方体水泥块：多面奇崛孤峰被一剑斜劈为左右两瓣一线天裂谷，缝透剑意寒芒，旁伴虬松）
    const rx = -10.5, rz = 55.8, ry = groundH(rx, rz);
    const leftHalf = new THREE.IcosahedronGeometry(0.88, 0); leftHalf.scale(0.76, 1.52, 0.92); leftHalf.rotateZ(0.2); leftHalf.rotateY(0.35);
    const rightHalf = new THREE.IcosahedronGeometry(0.76, 0); rightHalf.scale(0.72, 1.24, 0.88); rightHalf.rotateZ(-0.26); rightHalf.rotateY(-0.4);
    const baseRock = new THREE.IcosahedronGeometry(0.95, 0); baseRock.scale(1.28, 0.46, 1.08);
    nature._push(baseRock, rx, ry + 0.12, rz, C.rock2)
      ._push(leftHalf, rx - 0.38, ry + 1.02, rz - 0.04, C.rock)
      ._push(rightHalf, rx + 0.46, ry + 0.82, rz + 0.06, C.rock3)
      .blob(rx - 0.88, ry + 0.26, rz + 0.36, 0.34, C.rock2, 0.7)
      // 石缝乱叶间半掩的柳氏焦黑阵盘残芯暗示
      .cyl(rx + 0.62, ry + 0.16, rz + 0.68, 0.17, 0.18, 0.04, 0x2e2a28, 8, 0.25, 0, -0.2);
    // 裂谷深处凌厉剑痕寒芒
    glow.box(rx + 0.04, ry + 0.98, rz + 0.14, 0.055, 1.52, 0.48, 0xbfefff, 0.05, 0.1, -0.22)
      .cyl(rx + 0.62, ry + 0.18, rz + 0.68, 0.08, 0.08, 0.045, 0x7fe8c8, 8, 0.25, 0, -0.2);
    pine(nature, rx - 1.55, rz - 1.05, 1.28, R);
    addCircle(rx, rz, 1.12); W.labels.push({ x: rx, z: rz, y: ry + 2.65, text: "试剑巨石" });
  }

  /* —— 镇外：树林、草地、石头 —— */
  const keepClear = (x, z) => (Math.abs(x - NGATE.x) < 2.6 && z < TOWN.z0 + 1 && z > TOWN.z0 - 7) || pathDist(x, z) < 1.9 || Math.hypot(x - ALTAR.x, z - ALTAR.z) < ALTAR.r + 1.4 || Math.hypot(x - CAMP.x, z - CAMP.z) < CAMP.r + 0.6 || Math.abs(z - streamZ(x)) < 2.3 ||
    Math.hypot(x + 20.5, z - 13.5) < 5.6 || Math.hypot(x - 21.5, z - 36.8) < 3.4 || Math.hypot(x - 8.2, z - 29.5) < 3.0 || Math.hypot(x + 10.5, z - 55.8) < 2.8 ||
    (x > TOWN.x0 - 1.2 && x < TOWN.x1 + 1.2 && z > TOWN.z0 - 1.2 && z < TOWN.z1 + 1.6) || (x > -25 && x < -8 && z > 21 && z < 37) || (Math.abs(x - 1) < 7 && z > 44 && z < 52) || (x > 3 && x < 14 && z > 30 && z < 38 && hash(x * 3.1, z * 2.7) < 0.7);
  for (let i = 0; i < 560; i++) {
    const x = lerp(BOUNDS.x0 - 4, BOUNDS.x1 + 4, R()), z = lerp(BOUNDS.z0 - 4, BOUNDS.z1 + 4, R());
    if (keepClear(x, z)) continue;
    const edge = x < BOUNDS.x0 + 2 || x > BOUNDS.x1 - 2 || z < BOUNDS.z0 + 2 || z > BOUNDS.z1 - 2;
    if (terrainH(x, z) > 6.5 || terrainH(x, z) < -0.3) continue;
    const s = 0.85 + R() * 0.6, k = R();
    if (edge || k < 0.5) pine(nature, x, z, s * (edge ? 1.25 : 1), R); else if (k < 0.86) broad(nature, x, z, s, R); else if (k < 0.93) bamboo(nature, x, z, R); else broad(nature, x, z, s * 0.9, R, [C.peachB, C.peachA, C.peachC]);
  }
  for (let i = 0; i < 90; i++) { const x = lerp(BOUNDS.x0, BOUNDS.x1, R()), z = lerp(TOWN.z1 + 2, BOUNDS.z1, R()); if (pathDist(x, z) < 1.4 || Math.hypot(x - CAMP.x, z - CAMP.z) < CAMP.r - 1) continue; rock(nature, x, z, 0.25 + R() * R() * 0.9, R); }
  for (let i = 0; i < 1500; i++) { const x = lerp(BOUNDS.x0, BOUNDS.x1, R()), z = lerp(BOUNDS.z0, BOUNDS.z1, R()); if ((x > TOWN.x0 && x < TOWN.x1 && z > TOWN.z0 && z < TOWN.z1) || pathDist(x, z) < 1.1 || terrainH(x, z) < 0 || terrainH(x, z) > 3.5 || Math.hypot(x - CAMP.x, z - CAMP.z) < CAMP.r) continue; R() < 0.8 ? tuft(small, x, z, R) : flower(small, x, z, R); }
  for (let i = 0; i < 26; i++) { const x = lerp(BOUNDS.x0, BOUNDS.x1, R()), z = streamZ(x) + (R() - 0.5) * 3.4; rock(nature, x, z, 0.2 + R() * 0.35, R); }

  /* —— 溪上木桥 —— */
  {
    const b = BRIDGE;
    for (let i = 0; i < 9; i++) nature.boxB(b.x, b.y - 0.1, b.z - b.len / 2 + 0.3 + i * (b.len - 0.6) / 8, b.w, 0.1, 0.52, i % 2 ? C.woodL : C.wood);
    for (const sx of [-1, 1]) { nature.boxB(b.x + sx * (b.w / 2 - 0.05), b.y - 0.25, b.z, 0.14, 0.16, b.len, C.woodD); for (const sz of [-1, 0, 1]) nature.boxB(b.x + sx * (b.w / 2 - 0.05), b.y - 0.8, b.z + sz * (b.len / 2 - 0.3), 0.18, 1.7, 0.18, C.woodD); nature.boxB(b.x + sx * (b.w / 2 - 0.05), b.y + 0.72, b.z, 0.1, 0.1, b.len, C.wood); }
    boxes.push({ x0: b.x - b.w / 2 - 0.5, x1: b.x - b.w / 2 - 0.02, z0: b.z - b.len / 2 + 0.2, z1: b.z + b.len / 2 - 0.2 }, { x0: b.x + b.w / 2 + 0.02, x1: b.x + b.w / 2 + 0.5, z0: b.z - b.len / 2 + 0.2, z1: b.z + b.len / 2 - 0.2 });
  }

  /* —— 观云灵台 —— */
  {
    const a = ALTAR, y = a.h;
    nature.cyl(a.x, y + 0.08, a.z, 2.1, 2.3, 0.16, C.stoneC, 12); nature.cyl(a.x, y + 0.22, a.z, 1.35, 1.5, 0.14, C.stoneA, 12);
    for (let i = 0; i < 6; i++) { const an = i / 6 * 6.283 + 0.26, px = a.x + Math.cos(an) * 2.75, pz = a.z + Math.sin(an) * 2.75; nature.boxB(px, y, pz, 0.34, 1.15 + (i % 2) * 0.45, 0.34, i % 2 ? C.stoneA : C.stoneB); nature.boxB(px, y + 1.15 + (i % 2) * 0.45, pz, 0.46, 0.12, 0.46, C.stoneC); addCircle(px, pz, 0.3); }
    pine(nature, a.x - 2.4, a.z - 2.9, 1.35, R);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.55, 1.75, 24), glowMat(0x7fe8ff, 0.85)); ring.rotation.x = -Math.PI / 2; ring.position.set(a.x, y + 0.31, a.z); ring.layers.set(LAYER_FX); scene.add(ring);
    const ring2 = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.86, 6), glowMat(0x9ff2ff, 0.7)); ring2.rotation.x = -Math.PI / 2; ring2.position.set(a.x, y + 0.31, a.z); ring2.layers.set(LAYER_FX); scene.add(ring2);
    W.anim.push((t) => { ring.rotation.z = t * 0.25; ring2.rotation.z = -t * 0.6; ring.material.opacity = 0.6 + Math.sin(t * 2) * 0.25; });
    W.motes.push([a.x, y + 0.4, a.z]);
    W.altarLight = [a.x, y + 1.2, a.z];
    W.labels.push({ x: a.x, z: a.z, y: y + 3.4, text: "观云灵台" });
    // 上山石阶
    for (let i = 0; i < 7; i++) { const t = i / 6, sx = lerp(11.3, a.x - 2.9, t), sz = lerp(25.2, a.z - 0.2, t); nature.boxB(sx, groundH(sx, sz) - 0.12, sz, 0.75, 0.2, 1.5, i % 2 ? C.stoneA : C.stoneB); }
  }

  /* —— 南坡劫修营地 —— */
  {
    const c = CAMP;
    for (let i = 0; i < 26; i++) { const an = i / 26 * 6.283, gate = Math.abs(Math.atan2(Math.sin(an + Math.PI / 2), Math.cos(an + Math.PI / 2))) < 0.28; if (gate) continue; const px = c.x + Math.cos(an) * c.r, pz = c.z + Math.sin(an) * c.r, y = groundH(px, pz), h = 1.9 + (i % 3) * 0.25; nature.cyl(px, y + h / 2, pz, 0.1, 0.19, h, i % 2 ? C.wood : C.woodD, 5); nature.cone(px, y + h + 0.18, pz, 0.12, 0.36, C.woodL, 5); addCircle(px, pz, 0.36); }
    // 帐篷
    for (const [tx, tz, s, col] of [[-4.2, 3.2, 1.2, 0x7a5c44], [4.4, 2.6, 1.05, 0x6a5a4a], [0.4, 5.4, 1.45, 0x8a3a2e]]) { const x = c.x + tx, z = c.z + tz; nature.cone(x, 1.05 * s, z, 1.5 * s, 2.1 * s, col, 6, 0.5); nature.boxB(x, 0, z - 1.25 * s, 0.6 * s, 1.0 * s, 0.1, 0x2a1c14); nature.boxB(x, 2.05 * s, z, 0.08, 0.5, 0.08, C.woodD); addCircle(x, z, 1.25 * s); }
    crate(nature, c.x - 5.6, c.z - 1.2, 0.8, 0.4); crate(nature, c.x - 5.0, c.z - 1.9, 0.6, 1.1); barrel(nature, c.x + 5.8, c.z - 0.8); barrel(nature, c.x + 5.3, c.z - 1.6, 0.85);
    // 篝火
    for (let i = 0; i < 6; i++) { const an = i / 6 * 6.283; rock(nature, c.x + Math.cos(an) * 0.62, c.z + Math.sin(an) * 0.62, 0.2, R); }
    nature.box(c.x, 0.22, c.z, 0.9, 0.12, 0.14, C.woodD, 0, 0.6, 0.25); nature.box(c.x, 0.22, c.z, 0.9, 0.12, 0.14, C.trunkD, 0, -0.7, -0.25);
    W.fire = [c.x, 0.3, c.z]; addCircle(c.x, c.z, 0.8);
    // 旗
    nature.boxB(c.x - 2.2, 0, c.z - c.r + 0.4, 0.12, 3.3, 0.12, C.woodD); nature.boxB(c.x - 1.65, 2.3, c.z - c.r + 0.4, 1.0, 0.8, 0.05, 0x3a2a2a); nature.boxB(c.x - 1.65, 2.5, c.z - c.r + 0.43, 0.4, 0.4, 0.04, C.red);
    W.labels.push({ x: c.x, z: c.z - c.r, y: 4.2, text: "南坡 · 劫修营地" });
  }
  // 路牌
  { const x = 1.6, z = 21.2, y = groundH(x, z); nature.boxB(x, y, z, 0.12, 1.5, 0.12, C.woodD); nature.box(x - 0.42, y + 1.3, z, 0.8, 0.22, 0.06, C.woodL, 0, 0.3, 0); nature.box(x + 0.42, y + 1.02, z, 0.8, 0.22, 0.06, C.woodL, 0, -0.3, 0); nature.box(x, y + 0.74, z + 0.03, 0.7, 0.2, 0.06, C.woodL); addCircle(x, z, 0.2); }

  /* —— 断崖之下的云海 —— */
  {
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: 0xd7e3ee }));
    sea.rotation.x = -Math.PI / 2; sea.position.set(0, -9, 25); sea.layers.set(LAYER_FX); scene.add(sea);
    const cl = new VB();
    for (let i = 0; i < 70; i++) {
      const south = R() < 0.5, x = south ? lerp(BOUNDS.x0 - 20, BOUNDS.x1 + 30, R()) : BOUNDS.x1 + 4 + R() * 26, z = south ? BOUNDS.z1 + 3 + R() * 26 : lerp(BOUNDS.z0 - 10, BOUNDS.z1 + 26, R()), s = 2.5 + R() * 4;
      cl.blob(x, -8.4 + R() * 2.2, z, s, R() < 0.5 ? 0xffffff : 0xeaf1f7, 0.34);
    }
    const cm = new THREE.Mesh(cl.geo(), new THREE.MeshBasicMaterial({ vertexColors: true })); cm.layers.set(LAYER_FX); scene.add(cm);
    W.anim.push((t) => { cm.position.x = Math.sin(t * 0.03) * 3; cm.position.z = Math.cos(t * 0.021) * 2; });
  }

  const tm = town.mesh(), nm = nature.mesh(), sm = small.mesh(vcMat, false);
  scene.add(tm, nm, sm);
  const gm = new THREE.Mesh(glow.geo(), new THREE.MeshBasicMaterial({ vertexColors: true })); scene.add(gm);

  /* —— 溪水 —— */
  {
    const seg = 60, pos = [], idx = [];
    W.fall = [BOUNDS.x1 - 1.3, WATER_Y, streamZ(BOUNDS.x1 - 1.3)];
    for (let i = 0; i <= seg; i++) { const x = lerp(BOUNDS.x0 - 9, BOUNDS.x1 - 1.3, i / seg), z = streamZ(x); pos.push(x, WATER_Y, z - 2.3, x, WATER_Y, z + 2.3); if (i < seg) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const mat = createPixelWaterMat("stream");
    const water = new THREE.Mesh(g, mat); water.layers.set(LAYER_FX); scene.add(water);
    W.anim.push((t) => { mat.uniforms.t.value = t; });
  }

  /* —— 灯光 —— */
  const sun = new THREE.DirectionalLight(0xffe2b8, 2.4);
  sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536);
  const sc = sun.shadow.camera; sc.left = -24; sc.right = 24; sc.top = 24; sc.bottom = -24; sc.near = 1; sc.far = 120; sun.shadow.bias = -0.002; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  W.hemi = new THREE.HemisphereLight(0xc4d8ff, 0x8a7458, 1.5); scene.add(W.hemi);
  W.sun = sun; W.sunDir = new THREE.Vector3(-0.62, 0.55, 0.38).normalize();
  W.lamps = lights.map(([x, y, z]) => { const p = new THREE.PointLight(0xffa64a, 4.2, 6.5, 1.8); p.position.set(x, y, z); return p; });
  // 灯太多会拖慢手机：只留离镇中心最近的 6 盏做真实光源，其余只有发光体
  W.lamps.sort((a, b) => a.position.lengthSq() - b.position.lengthSq()).slice(0, 6).forEach((p) => scene.add(p));
  const al = new THREE.PointLight(0x7fe8ff, 7, 8, 1.6); al.position.set(...W.altarLight); scene.add(al);
  const fl = new THREE.PointLight(0xff7a2a, 9, 9, 1.7); fl.position.set(W.fire[0], 1.1, W.fire[2]); scene.add(fl); W.fireLight = fl;
  W.anim.push((t) => { fl.intensity = 8 + Math.sin(t * 13) * 1.5 + Math.sin(t * 7.3) * 1.2; al.intensity = 6 + Math.sin(t * 2) * 1.5; });

  /* —— 灵草与露天矿脉（可采集） —— */
  for (const [x, z] of [[-13.5, 24.5], [-17.2, 27.4], [-11.6, 29.8], [-15.4, 31.6], [-19.6, 30.2], [-21.4, 25.6], [-12.4, 33.6], [6.2, 31.6], [-4.6, 34.2]]) W.herbs.push({ x, z });
  for (const [x, z, kind] of [[-23.2, 15.6, "iron"], [-18.2, 15.8, "iron"], [-20.6, 10.2, "copper"], [18.8, 15.4, "copper"]]) W.herbs.push({ x, z, kind });

  /* —— 打坐点与转场口 —— */
  W.altar = { x: ALTAR.x, z: ALTAR.z, r: ALTAR.r };
  W.portals = [{ x: NGATE.x, z: NGATE.z + 1.1, r: 1.7, to: "sect", text: "上山 · 青云宗", needFlag: "chapter1", deny: "北山道直通青云宗山门。没有引荐玉牌，守山弟子不会放行。" }];
  return W;
}
export function zoneOf(x, z) {
  if (x > TOWN.x0 && x < TOWN.x1 && z > TOWN.z0 && z < TOWN.z1) return "青云镇";
  if (Math.hypot(x + 20.5, z - 13.5) < 6.0) return "猎户矿场";
  if (Math.hypot(x - ALTAR.x, z - ALTAR.z) < ALTAR.r + 2.2) return "观云灵台";
  if (Math.hypot(x - 21.5, z - 36.8) < 3.6) return "锁龙古碑";
  if (Math.hypot(x - CAMP.x, z - CAMP.z) < CAMP.r + 0.5) return "劫修营地";
  return z > streamZ(x) + 2.5 ? "南坡" : "镇外山野";
}
export { pathDist, streamZ };

export const townMap = {
  id: "town", name: "青云镇", sky: 0xbfd3e6, bounds: BOUNDS, circles, boxes, calm: ["青云镇"],
  groundH, zoneOf,
  blocked: (x, z, fly) => !fly && terrainH(x, z) < WATER_Y - 0.12 && !onBridge(x, z),     // 御剑可以飞过溪水
  spawn: { x: 0, z: 2.5, face: Math.PI },                       // 死亡回城 / 默认出生点
  arrive: { x: NGATE.x, z: NGATE.z + 2.2, face: Math.PI },        // 从青云宗下山后出现的位置
  build() { const g = new THREE.Group(); const W = buildWorld(g); W.group = g; return W; }
};
