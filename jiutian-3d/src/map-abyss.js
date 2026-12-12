// 地图 · 秘境（各秘境共用）：悬在虚空中的圆形石坪。北边两道岔路门、南边出口、三根阵石（阵门谜题用）。
// 不同秘境靠 W.setTheme 换天色、边缘光与灯光颜色。房间内容由 dungeon.js 按房间类型摆放。
import { THREE, VB, vcMat, glowMat, LAYER_FX } from "./gfx.js";
import { useEnv, rng, hash, vnoise, C, rock, terrainMesh } from "./kit.js";

const R0 = 9.6, BOUNDS = { x0: -14, x1: 14, z0: -14, z1: 14 };
export const ABYSS = { R: R0, DOORS: [[-3.6, -8.2], [3.6, -8.2]], EXIT: [0, 8.6], PILLARS: [[-4.6, -1.2], [0, -4.2], [4.6, -1.2]], START: [0, 6.2] };
export function terrainH(x, z) { const r = Math.hypot(x, z); return r < R0 ? 0 : -(r - R0) * (r - R0) * 2.5 - 0.3; }
const groundH = terrainH;
const blocked = (x, z) => Math.hypot(x, z) > R0 - 0.3;
const circles = [], boxes = [];
function groundColor(x, z) {
  const r = Math.hypot(x, z), n = hash(Math.floor(x * 2), Math.floor(z * 2));
  if (r > R0) return n < 0.5 ? 0x3a3840 : 0x2e2c34;
  if (r > R0 - 0.5) return 0x6a6670;
  if (Math.abs(r - 3.2) < 0.18 || Math.abs(r - 6.4) < 0.14) return 0x8a8494;
  if (r < 1.2) return 0x7a7484;
  return ((Math.floor(x * 0.8) + Math.floor(z * 0.8)) & 1) ? 0x4e4a56 : 0x5a5662;
}
function swirl(color, r = 1.1) {
  const g = new THREE.Group();
  const a = new THREE.Mesh(new THREE.CircleGeometry(r, 20), glowMat(color, 0.55)); const b = new THREE.Mesh(new THREE.RingGeometry(r * 0.5, r * 0.62, 6), glowMat(0xffffff, 0.6));
  a.layers.set(LAYER_FX); b.layers.set(LAYER_FX); b.position.z = 0.01; g.add(a, b); g.userData = { a, b }; return g;
}
export function buildAbyss(scene) {
  useEnv({ groundH, circles, boxes });
  const R = rng(20261210), stone = new VB(), W = { herbs: [], petals: [], smoke: [], motes: [[0, 0.3, 0]], anim: [], labels: [] };
  scene.add(terrainMesh(BOUNDS.x0 - 4, BOUNDS.x1 + 4, BOUNDS.z0 - 4, BOUNDS.z1 + 4, 0.5, terrainH, groundColor));
  // 外圈残柱（装饰，在可走范围之外）
  for (let i = 0; i < 14; i++) { const an = i / 14 * 6.283 + 0.1, x = Math.cos(an) * (R0 + 0.7), z = Math.sin(an) * (R0 + 0.7); if (z < -6 && Math.abs(x) < 6) continue; if (z > 7 && Math.abs(x) < 2.5) continue; const h = 1.2 + R() * 2.4; stone.boxB(x, -0.6, z, 0.7, h, 0.7, i % 2 ? 0x5a5662 : 0x4e4a56); stone.boxB(x, h - 0.6, z, 0.85, 0.16, 0.85, 0x6a6670); }
  // 门框与出口框
  const frame = (x, z) => { stone.boxB(x - 1.25, 0, z, 0.35, 2.8, 0.35, 0x6a6670).boxB(x + 1.25, 0, z, 0.35, 2.8, 0.35, 0x6a6670).boxB(x, 2.8, z, 3.0, 0.35, 0.45, 0x7a7484); circles.push({ x: x - 1.25, z, r: 0.3 }, { x: x + 1.25, z, r: 0.3 }); };
  for (const [x, z] of ABYSS.DOORS) frame(x, z); frame(ABYSS.EXIT[0], ABYSS.EXIT[1]);
  // 阵石
  for (const [x, z] of ABYSS.PILLARS) { stone.boxB(x, 0, z, 0.6, 1.5, 0.6, 0x5a5662); circles.push({ x, z, r: 0.42 }); }
  // 漂浮碎石
  const far = new VB(); for (let i = 0; i < 40; i++) { const an = R() * 6.283, r = 13 + R() * 14; far.blob(Math.cos(an) * r, -3 - R() * 8, Math.sin(an) * r, 0.5 + R() * 1.6, R() < 0.5 ? 0x3a3840 : 0x4a4652, 0.7); }
  scene.add(stone.mesh(), far.mesh(vcMat, false));
  // 门、出口、阵石的光
  W.doors = ABYSS.DOORS.map(([x, z]) => { const s = swirl(0x9a6aff); s.position.set(x, 1.35, z); scene.add(s); return s; });
  W.exit = swirl(0x8ad8ff, 1.0); W.exit.position.set(ABYSS.EXIT[0], 1.35, ABYSS.EXIT[1]); scene.add(W.exit);
  W.pillars = ABYSS.PILLARS.map(([x, z]) => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), glowMat(0xffe08a, 0.25)); m.position.set(x, 1.85, z); m.layers.set(LAYER_FX); scene.add(m); return m; });
  W.anim.push((t) => { for (const d of [...W.doors, W.exit]) { d.userData.b.rotation.z = t * 1.5; d.userData.a.material.opacity = 0.45 + Math.sin(t * 3) * 0.12; } for (const p of W.pillars) p.rotation.y = t * 1.5; });
  const rim = new THREE.Mesh(new THREE.RingGeometry(R0 - 0.1, R0 + 0.15, 48), glowMat(0x9a6aff, 0.6)); rim.rotation.x = -Math.PI / 2; rim.position.y = 0.04; rim.layers.set(LAYER_FX); scene.add(rim);
  // 灯光
  const sun = new THREE.DirectionalLight(0xc8c0ff, 1.3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  const sc = sun.shadow.camera; sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -14; sc.near = 1; sc.far = 120; sun.shadow.bias = -0.002;
  scene.add(sun, sun.target); W.hemi = new THREE.HemisphereLight(0xa8a0d8, 0x2a2430, 1.1); scene.add(W.hemi);
  const core = new THREE.PointLight(0x9a6aff, 8, 16, 1.4); core.position.set(0, 3, 0); scene.add(core);
  W.sun = sun; W.sunDir = new THREE.Vector3(-0.4, 0.8, 0.4).normalize();
  W.setTheme = (th) => { rim.material.color.set(th.rim); core.color.set(th.light); for (const d of W.doors) d.userData.a.material.color.set(th.rim); abyssMap.sky = th.sky; };
  W.portals = []; W.altar = null;
  return W;
}
export const abyssMap = {
  id: "abyss", name: "秘境", sky: 0x14121e, fixedLight: true, bounds: BOUNDS, circles, boxes, calm: [],
  groundH, zoneOf: () => "秘境", blocked,
  spawn: { x: 0, z: 6.2, face: Math.PI }, arrive: { x: 0, z: 6.2, face: Math.PI },
  build() { const g = new THREE.Group(); const W = buildAbyss(g); W.group = g; return W; }
};
