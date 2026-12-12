// 建模工具箱：两张地图共用的随机数、调色板、建筑 / 植被 / 摆件构件与地形网格。
// 构件内部要查地面高度、登记碰撞体，所以建图前先 useEnv({ groundH, circles, boxes }) 指定当前地图。
import { THREE, VB, vcMat } from "./gfx.js";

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


/* ---------- 调色板 ---------- */
export const C = {
  grassA: 0x6f9f4a, grassB: 0x64934a, grassC: 0x7daa50, grassD: 0x588742, dirt: 0xb89466, dirt2: 0xa9855a, stoneA: 0x9a948c, stoneB: 0x8a857e, stoneC: 0xa8a29a,
  sand: 0xc9b98a, rock: 0x7f7b78, rock2: 0x6c6966, rock3: 0x938f8a, camp: 0x8a7458,
  wood: 0x7a4a2c, woodD: 0x5c3620, woodL: 0xa0693c, plaster: 0xe9dcc3, plaster2: 0xd8c8aa, red: 0xa63a2a, redD: 0x7d2a20,
  roofA: 0x3f5a63, roofB: 0x354d55, roofC: 0x4a6a73, roofRedA: 0x8c4630, roofRedB: 0x783a28, gold: 0xe0b34a,
  pineA: 0x2f5d3f, pineB: 0x3a6f47, pineC: 0x478253, leafA: 0x4f8f45, leafB: 0x5fa24d, leafC: 0x74b356, trunk: 0x6a4428, trunkD: 0x4e321e,
  peachA: 0xf2a7c3, peachB: 0xe889ae, peachC: 0xfbd0de, bamboo: 0x6fae52, bambooD: 0x4f8a3e,
  cloth1: 0xc2553f, cloth2: 0x3f6f9a, cloth3: 0xd8a23a, lantern: 0xff9a3c, paper: 0xfff0c2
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
  vb.box(x, y + 0.34, z, 0.26, 0.06, 0.26, C.redD); vb.box(x, y - 0.02, z, 0.26, 0.06, 0.26, C.redD);
  glow.box(x, y + 0.16, z, 0.34, 0.32, 0.34, C.lantern);
  vb.box(x, y - 0.14, z, 0.05, 0.18, 0.05, C.gold);
}
export function stall(vb, x, z, cloth) {
  const y = groundH(x, z);
  for (const a of [-1.2, 1.2]) for (const b of [-0.8, 0.8]) vb.boxB(x + a, y, z + b, 0.12, 2.0, 0.12, C.woodD);
  vb.box(x, y + 2.1, z + 0.15, 3.0, 0.1, 2.2, cloth, -0.16, 0, 0);
  vb.box(x - 0.75, y + 2.13, z + 0.15, 0.5, 0.1, 2.22, C.paper, -0.16, 0, 0); vb.box(x + 0.75, y + 2.13, z + 0.15, 0.5, 0.1, 2.22, C.paper, -0.16, 0, 0);
  vb.boxB(x, y, z, 2.2, 0.75, 0.9, C.woodL); vb.boxB(x, y + 0.75, z, 2.4, 0.08, 1.05, C.wood);
  vb.boxB(x - 0.6, y + 0.83, z, 0.26, 0.3, 0.26, 0x6b8a8f); vb.boxB(x, y + 0.83, z + 0.1, 0.2, 0.2, 0.2, C.plaster); vb.boxB(x + 0.6, y + 0.83, z - 0.1, 0.3, 0.16, 0.3, C.cloth3);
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
/* ---------- 植被 ---------- */
export function pine(vb, x, z, s, R) {
  const y = groundH(x, z);
  vb.cyl(x, y + 0.7 * s, z, 0.13 * s, 0.2 * s, 1.4 * s, C.trunkD, 6);
  const cs = [C.pineA, C.pineB, C.pineC];
  for (let i = 0; i < 3; i++) vb.cone(x, y + (1.5 + i * 0.85) * s, z, (1.15 - i * 0.28) * s, 1.35 * s, cs[i], 7, R() * 3);
  addCircle(x, z, 0.32 * s);
}
export function broad(vb, x, z, s, R, pal = [C.leafA, C.leafB, C.leafC]) {
  const y = groundH(x, z);
  vb.cyl(x, y + 0.8 * s, z, 0.14 * s, 0.22 * s, 1.6 * s, C.trunk, 6);
  vb.blob(x, y + 2.2 * s, z, 1.05 * s, pal[0], 0.85);
  vb.blob(x + 0.55 * s, y + 2.55 * s, z + 0.2 * s, 0.7 * s, pal[1], 0.9);
  vb.blob(x - 0.5 * s, y + 2.5 * s, z - 0.25 * s, 0.68 * s, pal[1], 0.9);
  vb.blob(x + 0.05 * s, y + 3.0 * s, z, 0.58 * s, pal[2], 0.9);
  addCircle(x, z, 0.34 * s);
}
export function bamboo(vb, x, z, R) {
  const y = groundH(x, z), n = 4 + Math.floor(R() * 4);
  for (let i = 0; i < n; i++) {
    const a = R() * 6.28, r = R() * 0.55, h = 2.6 + R() * 1.8, bx = x + Math.cos(a) * r, bz = z + Math.sin(a) * r, c = R() < 0.5 ? C.bamboo : C.bambooD;
    vb.cyl(bx, y + h / 2, bz, 0.045, 0.06, h, c, 5);
    for (let k = 1; k < 4; k++) vb.cyl(bx, y + h * k / 4, bz, 0.07, 0.07, 0.05, C.bambooD, 5);
    vb.blob(bx + (R() - 0.5) * 0.3, y + h + 0.1, bz + (R() - 0.5) * 0.3, 0.32 + R() * 0.18, R() < 0.5 ? C.leafB : C.leafC, 0.6);
  }
  addCircle(x, z, 0.5);
}
export function rock(vb, x, z, s, R) {
  const y = groundH(x, z);
  const g = new THREE.IcosahedronGeometry(s, 0); g.scale(1 + R() * 0.5, 0.6 + R() * 0.4, 1 + R() * 0.5); g.rotateY(R() * 6.28);
  vb._push(g, x, y + s * 0.3, z, [C.rock, C.rock2, C.rock3][Math.floor(R() * 3)]);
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
  const m = new THREE.Mesh(g, vcMat); m.receiveShadow = true; m.castShadow = false;
  return m;
}
