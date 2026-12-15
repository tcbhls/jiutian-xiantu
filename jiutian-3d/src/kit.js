// 建模工具箱：两张地图共用的随机数、调色板、建筑 / 植被 / 摆件构件与地形网格。
// 构件内部要查地面高度、登记碰撞体，所以建图前先 useEnv({ groundH, circles, boxes }) 指定当前地图。
import { THREE, VB, vcMat } from "./gfx.js";
import { getTerrainPixelMat } from "./pixel-tiles.js";

let E = { groundH: () => 0, circles: [], boxes: [] };
export function useEnv(e) { E = e; }
const groundH = (x, z) => E.groundH(x, z);
const addCircle = (x, z, r) => E.circles.push({ x, z, r });
const addBox = (x, z, w, d) => E.boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });

/* ---------- 可复现的随机 ---------- */
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function vnoise(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf); return lerp(lerp(hash(xi, zi), hash(xi + 1, zi), u), lerp(hash(xi, zi + 1), hash(xi + 1, zi + 1), u), v); }


/* ---------- 调色板（元气骑士风：明快暖阳高饱和像素色系） ---------- */
export const C = {
  grassA: 0x72b44c, grassB: 0x62a44a, grassC: 0x86c456, grassD: 0x549244, dirt: 0xc69e6a, dirt2: 0xb68d5c, stoneA: 0xa49e96, stoneB: 0x928d86, stoneC: 0xb6b0a6,
  sand: 0xd8c48c, rock: 0x828084, rock2: 0x6e6e74, rock3: 0x989698, camp: 0x967c5c,
  wood: 0x865030, woodD: 0x5e3620, woodL: 0xb07442, plaster: 0xf4ead6, plaster2: 0xe4d4b6, red: 0xc23e2e, redD: 0x8e2a20,
  roofA: 0x3b6070, roofB: 0x2f5060, roofC: 0x4c7484, roofRedA: 0xa64430, roofRedB: 0x8a3426, gold: 0xf0be48,
  pineA: 0x2d6846, pineB: 0x3c7d52, pineC: 0x50945e, leafA: 0x4fa048, leafB: 0x66b852, leafC: 0x82cc5e, trunk: 0x784c2e, trunkD: 0x563520,
  peachA: 0xffa8c8, peachB: 0xf084ae, peachC: 0xffd6e6, bamboo: 0x74bd54, bambooD: 0x509640,
  cloth1: 0xd8523c, cloth2: 0x3c7eb4, cloth3: 0xeab038, lantern: 0xffa63e, paper: 0xfff4ca
};


/* ---------- 建筑部件 ---------- */
/** 中式坡屋顶：层层内收的方块叠出瓦面，四角起翘 */
export function roof(vb, x, y, z, w, d, layers, a, b, ridge = true) {
  const th = 0.26, ov = 0.75;
  for (let i = 0; i < layers; i++) {
    const k = i / layers, ww = w + ov * 2 - k * (w + ov * 2 - (ridge ? w * 0.55 : 0.6)), dd = d + ov * 2 - k * (d + ov * 2 - 0.5);
    vb.boxB(x, y + i * th, z, ww, th, dd, i % 2 ? b : a);
    if (i === 0) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      vb.boxB(x + sx * (ww / 2 - 0.05), y + 0.1, z + sz * (dd / 2 - 0.05), 0.5, 0.2, 0.5, b);
      vb.boxB(x + sx * (ww / 2 + 0.16), y + 0.26, z + sz * (dd / 2 + 0.16), 0.3, 0.2, 0.3, a);
    }
  }
  if (ridge) {
    const ry = y + layers * th;
    vb.boxB(x, ry, z, w * 0.55 + 0.3, 0.18, 0.32, C.roofB);
    for (const sx of [-1, 1]) vb.boxB(x + sx * (w * 0.275 + 0.15), ry + 0.1, z, 0.22, 0.3, 0.36, a);
  }
}
export function house(vb, glow, x, z, w, d, opt = {}) {
  const wallH = opt.wallH || 2.3, y = opt.y || 0, ra = opt.roofA || C.roofA, rb = opt.roofB || C.roofB, wall = opt.wall || C.plaster;
  if (!opt.noBase) vb.boxB(x, y, z, w + 0.5, 0.3, d + 0.5, C.stoneB);
  vb.boxB(x, y + 0.3, z, w, wallH, d, wall);
  vb.boxB(x, y + 0.3, z, w + 0.04, 0.5, d + 0.04, opt.dado || C.plaster2);
  // 柱与梁
  const px = [-w / 2, w / 2], pz = [-d / 2, d / 2];
  for (const a of px) for (const b of pz) vb.boxB(x + a, y + 0.3, z + b, 0.28, wallH, 0.28, C.woodD);
  const cols = Math.max(1, Math.round(w / 2.6));
  for (let i = 1; i < cols; i++) vb.boxB(x - w / 2 + (w / cols) * i, y + 0.3, z + d / 2, 0.2, wallH, 0.2, C.woodD);
  vb.boxB(x, y + 0.3 + wallH - 0.22, z, w + 0.2, 0.22, d + 0.2, C.wood);
  // 正面门窗（朝南 +z）
  const fz = z + d / 2 + 0.03;
  if (opt.door !== false) {
    const dx = x + (opt.doorX || 0);
    vb.boxB(dx, y + 0.3, fz, 1.3, 1.75, 0.1, C.woodD);
    vb.boxB(dx, y + 0.3, fz + 0.03, 1.02, 1.55, 0.08, opt.doorC || 0x3a2418);
    vb.boxB(dx, y + 2.05, fz + 0.02, 1.5, 0.14, 0.12, C.red);
    vb.boxB(dx, y, z + d / 2 + 0.55, 1.7, 0.16, 0.7, C.stoneC);
  }
  for (const wx of opt.windows || []) {
    vb.boxB(x + wx, y + 1.15, fz, 1.0, 0.9, 0.08, C.woodD);
    glow.boxB(x + wx, y + 1.25, fz + 0.03, 0.8, 0.7, 0.06, C.paper);
    vb.boxB(x + wx, y + 1.25, fz + 0.06, 0.07, 0.7, 0.04, C.woodD); vb.boxB(x + wx, y + 1.56, fz + 0.06, 0.8, 0.07, 0.04, C.woodD);
  }
  roof(vb, x, y + 0.3 + wallH, z, w, d, opt.layers || 4, ra, rb);
  if (!opt.noCollide) addBox(x, z, w + 0.4, d + 0.4);
}
export function lanternPost(vb, glow, lights, x, z, h = 2.4) {
  const y = groundH(x, z);
  vb.boxB(x, y, z, 0.16, h, 0.16, C.woodD); vb.boxB(x, y + h - 0.12, z + 0.25, 0.1, 0.1, 0.6, C.woodD);
  hangLantern(vb, glow, x, y + h - 0.75, z + 0.48);
  lights.push([x, y + h - 0.5, z + 0.48]);
  addCircle(x, z, 0.22);
}
export function hangLantern(vb, glow, x, y, z) {
  vb.box(x, y + 0.46, z, 0.04, 0.2, 0.04, C.woodD);
  vb.cyl(x, y + 0.34, z, 0.14, 0.16, 0.06, C.redD, 8);
  vb.cyl(x, y - 0.02, z, 0.16, 0.14, 0.06, C.redD, 8);
  glow.cyl(x, y + 0.16, z, 0.19, 0.19, 0.31, C.lantern, 8);
  vb.box(x, y - 0.14, z, 0.05, 0.18, 0.05, C.gold);
  // 叠加柔和像素暖黄光晕，提升古镇与仙境氛围感
  vb.addHalo(x, y + 0.16, z, 0.62, 0xffaa44);
}
export function stall(vb, x, z, cloth) {
  const y = groundH(x, z);
  for (const a of [-1.2, 1.2]) for (const b of [-0.8, 0.8]) vb.boxB(x + a, y, z + b, 0.13, 2.0, 0.13, C.woodD);
  vb.box(x, y + 2.1, z + 0.15, 3.04, 0.11, 2.22, cloth, -0.16, 0, 0);
  vb.box(x - 0.76, y + 2.13, z + 0.15, 0.52, 0.1, 2.24, C.paper, -0.16, 0, 0);
  vb.box(x + 0.76, y + 2.13, z + 0.15, 0.52, 0.1, 2.24, C.paper, -0.16, 0, 0);
  // 货摊前檐装饰波浪垂帘（纯视觉，不改碰撞）
  for (let i = -3; i <= 3; i++) {
    vb.box(x + i * 0.42, y + 1.84, z + 1.22, 0.34, 0.2, 0.05, (i & 1) ? C.paper : cloth);
  }
  vb.boxB(x, y, z, 2.2, 0.75, 0.9, C.woodL); vb.boxB(x, y + 0.75, z, 2.4, 0.09, 1.06, C.wood);
  vb.cyl(x - 0.62, y + 0.98, z, 0.12, 0.15, 0.3, 0x5c8fa0, 8);
  vb.boxB(x, y + 0.84, z + 0.08, 0.24, 0.22, 0.22, C.plaster);
  vb.boxB(x + 0.62, y + 0.84, z - 0.08, 0.34, 0.16, 0.3, C.cloth3);
  vb.addShadow(x, y + 0.03, z, 1.55, 1.05, 0.24);
  addBox(x, z, 2.4, 1.1);
}
export function barrel(vb, x, z, s = 1) { const y = groundH(x, z); vb.cyl(x, y + 0.4 * s, z, 0.3 * s, 0.26 * s, 0.8 * s, C.woodL, 8); vb.cyl(x, y + 0.62 * s, z, 0.315 * s, 0.315 * s, 0.07, C.woodD, 8); vb.cyl(x, y + 0.2 * s, z, 0.3 * s, 0.3 * s, 0.07, C.woodD, 8); addCircle(x, z, 0.32 * s); }
export function crate(vb, x, z, s = 0.7, ry = 0) { const y = groundH(x, z); vb.boxB(x, y, z, s, s, s, C.woodL, ry); vb.boxB(x, y + s * 0.42, z, s + 0.04, s * 0.14, s + 0.04, C.wood, ry); addCircle(x, z, s * 0.55); }
export function jar(vb, x, z, c = 0x6b4a3a) { const y = groundH(x, z); vb.cyl(x, y + 0.28, z, 0.2, 0.26, 0.56, c, 7); vb.cyl(x, y + 0.6, z, 0.13, 0.2, 0.12, c, 7); vb.cyl(x, y + 0.68, z, 0.16, 0.16, 0.05, C.red, 7); addCircle(x, z, 0.28); }
export function wallSeg(vb, x0, z0, x1, z1) {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 1.0)), horiz = Math.abs(x1 - x0) > Math.abs(z1 - z0);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = lerp(x0, x1, t), z = lerp(z0, z1, t), y = Math.min(groundH(x, z), 0.2), w = horiz ? len / n + 0.02 : 0.7, d = horiz ? 0.7 : len / n + 0.02;
    vb.boxB(x, y - 0.4, z, w, 2.6, d, i % 2 ? 0xb9b2a6 : 0xaaa397);
    vb.boxB(x, y + 2.2, z, w + 0.12, 0.18, d + 0.12, C.roofB);
    if (i % 2 === 0) vb.boxB(x, y + 2.38, z, horiz ? w * 0.6 : 0.5, 0.3, horiz ? 0.5 : d * 0.6, C.roofA);
  }
  addBox((x0 + x1) / 2, (z0 + z1) / 2, horiz ? len : 0.8, horiz ? 0.8 : len);
}
/* ---------- 植被（告别六棱锥与二十面体宝石 → 手绘圆润层叠像素树冠 + 柔和树荫） ---------- */
export function pine(vb, x, z, s, R) {
  const y = groundH(x, z), fl = R() < 0.5, jx = (R() - 0.5) * 0.14 * s;
  // 根基稳实的斑驳松树干
  vb.cyl(x, y + 0.16 * s, z, 0.21 * s, 0.27 * s, 0.32 * s, C.trunkD, 7);
  vb.cyl(x, y + 0.88 * s, z, 0.13 * s, 0.21 * s, 1.35 * s, C.trunkD, 7);
  // 3 层错落圆润手绘松针像素冠（带深墨外框、alphaTest 写入深度，彻底告别六棱锥）
  vb.addCrown(x + jx * 0.4, y + 1.85 * s, z - 0.08 * s, 1.32 * s, "pine", 0xe8f0ec, 0.88, fl);
  vb.addCrown(x - jx * 0.5, y + 2.48 * s, z + 0.06 * s, 1.06 * s, "pine", 0xf8fff6, 0.90, !fl);
  vb.addCrown(x + jx * 0.3, y + 3.06 * s, z + 0.12 * s, 0.78 * s, "pine", 0xffffff, 0.94, fl);
  vb.addShadow(x, y + 0.035, z, 1.35 * s, 1.05 * s, 0.36);
  addCircle(x, z, 0.32 * s);
}
export function broad(vb, x, z, s, R, pal = [C.leafA, C.leafB, C.leafC]) {
  const y = groundH(x, z), fl = R() < 0.5;
  const p0 = pal[0] || C.leafA;
  // 自动判定桃树/樱树（红通道显著高于绿通道）
  const isPeach = ((p0 >> 16) & 255) > 190 && ((p0 >> 8) & 255) < 185;
  const kind = isPeach ? "peach" : "broad";
  // 斑驳微弯树干 + 根基 + 小侧杈
  vb.cyl(x, y + 0.18 * s, z, 0.22 * s, 0.29 * s, 0.36 * s, C.trunkD, 7);
  vb.cyl(x, y + 0.92 * s, z, 0.14 * s, 0.22 * s, 1.48 * s, C.trunk, 7);
  vb.cyl(x + 0.24 * s, y + 1.56 * s, z, 0.06 * s, 0.10 * s, 0.62 * s, C.trunk, 6, 0, 0, -0.58);
  vb.cyl(x - 0.22 * s, y + 1.50 * s, z, 0.06 * s, 0.10 * s, 0.56 * s, C.trunk, 6, 0, 0, 0.52);
  // 4 层蓬松圆润像素树冠（后底暗层 + 左右丰满侧冠 + 中央饱满主冠，确保树后角色触发真实遮挡剪影）
  vb.addCrown(x - 0.52 * s, y + 2.24 * s, z - 0.18 * s, 1.02 * s, kind, 0xe8e4ee, 0.90, !fl);
  vb.addCrown(x + 0.56 * s, y + 2.28 * s, z - 0.12 * s, 0.98 * s, kind, 0xf0ecf4, 0.90, fl);
  vb.addCrown(x, y + 2.38 * s, z + 0.08 * s, 1.32 * s, kind, 0xffffff, 0.92, fl);
  vb.addCrown(x + (R() - 0.5) * 0.2 * s, y + 2.98 * s, z + 0.16 * s, 0.88 * s, kind, 0xffffff, 0.88, !fl);
  vb.addShadow(x, y + 0.035, z, 1.55 * s, 1.2 * s, 0.36);
  addCircle(x, z, 0.34 * s);
}
export function bamboo(vb, x, z, R) {
  const y = groundH(x, z), n = 4 + Math.floor(R() * 4);
  for (let i = 0; i < n; i++) {
    const a = R() * 6.28, r = R() * 0.55, h = 2.6 + R() * 1.8, bx = x + Math.cos(a) * r, bz = z + Math.sin(a) * r, c = R() < 0.5 ? C.bamboo : C.bambooD;
    vb.cyl(bx, y + h / 2, bz, 0.045, 0.06, h, c, 5);
    for (let k = 1; k < 4; k++) vb.cyl(bx, y + h * k / 4, bz, 0.07, 0.07, 0.05, C.bambooD, 5);
    vb.addCrown(bx + (R() - 0.5) * 0.25, y + h + 0.12, bz + (R() - 0.5) * 0.25, 0.56 + R() * 0.22, "bamboo", R() < 0.5 ? 0xf2ffe8 : 0xffffff, 0.82, R() < 0.5);
  }
  vb.addShadow(x, y + 0.035, z, 0.95, 0.78, 0.26);
  addCircle(x, z, 0.5);
}
export function rock(vb, x, z, s, R) {
  const y = groundH(x, z), ry = R() * 6.28;
  const c0 = [C.rock, C.rock2, C.rock3][Math.floor(R() * 3)];
  const c1 = c0 === C.rock2 ? C.rock : C.rock3;
  // 自然错落的多块圆润叠石（彻底取代锐角二十面体碎块，无机械圆饼盖子感）
  const dx = (R() - 0.5) * s * 0.36, dz = (R() - 0.5) * s * 0.32;
  vb.cyl(x, y + s * 0.22, z, s * 0.68, s * 0.94, s * 0.44, c0, 7, 0.06, ry, -0.05);
  vb.cyl(x + dx, y + s * 0.46, z + dz, s * 0.36, s * 0.62, s * 0.34, c1, 7, -0.05, ry + 0.9, 0.06);
  if (s >= 0.42) {
    // 伴生小砾石块 + 柔和地荫
    vb.cyl(x - dx * 1.15, y + s * 0.16, z - dz * 1.1, s * 0.30, s * 0.44, s * 0.28, C.rock2, 6, 0, ry + 1.4, 0);
    vb.addShadow(x, y + 0.03, z, s * 1.05, s * 0.85, 0.22);
  }
  if (s > 0.45) addCircle(x, z, s * 0.9);
}
export function tuft(vb, x, z, R) {
  const y = groundH(x, z), c = R() < 0.5 ? 0x86b85a : 0x93c463;
  for (let i = 0; i < 3; i++) vb.cone(x + (R() - 0.5) * 0.25, y + 0.14, z + (R() - 0.5) * 0.25, 0.05, 0.3 + R() * 0.12, c, 3, R() * 3);
}
export function flower(vb, x, z, R) {
  const y = groundH(x, z), c = [0xf4e27a, 0xf2a7c3, 0xffffff, 0xc7a3f0][Math.floor(R() * 4)];
  vb.boxB(x, y, z, 0.04, 0.2, 0.04, 0x5f9a45); vb.boxB(x, y + 0.2, z, 0.13, 0.09, 0.13, c);
}


/** 地形网格：每格一个颜色，按 hFn 高度、colFn 颜色生成 */
export function terrainMesh(x0, x1, z0, z1, cs, hFn, colFn) {
  const nx = Math.round((x1 - x0) / cs), nz = Math.round((z1 - z0) / cs);
  const pos = new Float32Array(nx * nz * 18), col = new Float32Array(nx * nz * 18), c = new THREE.Color();
  const H = new Float32Array((nx + 1) * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) H[j * (nx + 1) + i] = hFn(x0 + i * cs, z0 + j * cs);
  let o = 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const xa = x0 + i * cs, xb = xa + cs, za = z0 + j * cs, zb = za + cs;
    const h00 = H[j * (nx + 1) + i], h10 = H[j * (nx + 1) + i + 1], h01 = H[(j + 1) * (nx + 1) + i], h11 = H[(j + 1) * (nx + 1) + i + 1];
    c.set(colFn(xa + cs / 2, za + cs / 2));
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
