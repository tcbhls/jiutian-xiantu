// 海外蓬莱：主岛玉阶串联殿前、护礁台与渡口；两翼各自连通崖道和听潮孤礁。
// 仙境视觉升级版：白玉三门牌坊、沧海殿飞檐仙鹤与玉栏香炉、听潮崖迎客苍松与石桌酒具、东礁拍岸浪沫、后山海眼温泉灵阵氤氲花雾。
// 严禁改动任何 groundH / blocked / circles / boxes / portals / altar 逻辑坐标与碰撞体积！
import { THREE, VB, vcMat, glowMat, LAYER_FX } from "./gfx.js";
import { useEnv, C, rng, hash, sstep, vnoise, house, rock, pine, lanternPost, stall, terrainMesh } from "./kit.js";
import { createPixelWaterMat } from "./pixel-tiles.js";
import { VFX_ASSETS } from "./fx.js";
import { getRuneDiscGeo } from "./vfx-meshes.js";
import { createRuneCircleMat } from "./vfx-shaders.js";

const bounds = { x0: -32, x1: 32, z0: -34, z1: 32 };
const circles = [], boxes = [];
const edge = (x, z) => Math.min(
  Math.hypot(x / 21, (z + 3) / 25),
  Math.hypot((x + 12) / 9, (z + 22) / 9),
  Math.hypot((x - 18) / 6, (z - 8) / 5),
  Math.hypot((x + 17) / 7, (z + 8) / 8)
);
function groundH(x, z) {
  if (Math.abs(x) < 2.3 && z >= 17 && z < 25) return .32;
  const d = edge(x, z), cliff = sstep(-1, -10, z);
  const h = .36 + 1.2 * cliff + .55 * sstep(-10, -19, x) + .22 * vnoise(x * .32, z * .31);
  return h - (h + 1.4) * sstep(.91, 1.09, d);
}
const blocked = (x, z, fly) => !fly && groundH(x,z) < -.25;
function zoneOf(x,z) {
  if (z > 17) return "仙岛渡口";
  if (z < -19 && x < -7) return "海眼温泉";
  if (x < -11) return "听潮崖";
  if (z < -9) return "沧海殿";
  if (x > 13 && z > 3) return "东礁垂钓台";
  if (x > 6 && z < 1) return "剑阁坊市";
  return z > 5 ? "南岸护礁阵" : "蓬莱仙岛";
}
function color(x, z) {
  const n = hash(Math.floor(x * 2), Math.floor(z * 2));
  if (groundH(x, z) < 0) return n < .6 ? 0x427f84 : 0x539c9a;
  if (Math.abs(x) < 2.4 || Math.abs(z + 5) < 1.3 || Math.hypot(x, z - 10.5) < 5.6)
    return n > .6 ? 0xdddcd1 : 0xcdd8cf;
  if (edge(x,z) > .85 || z < -21) return n < .5 ? 0x769494 : 0x708184;
  return n > .5 ? 0x619c7b : 0x76aa83;
}

/** 构造一只展翼/伫立的蓬莱白玉仙鹤（纯 VB 顶点几何，零碰撞副作用） */
function addJadeCrane(vb, x, y, z, ry = 0, spread = 0.35) {
  const cr = new VB();
  // 修长金足、洁白鹤躯、墨羽尾翼、修长曲颈、丹顶朱冠与金喙
  cr.cyl(-0.07, 0.18, 0, 0.018, 0.018, 0.36, 0xd8a848, 5)
    .cyl(0.07, 0.18, 0, 0.018, 0.018, 0.36, 0xd8a848, 5)
    .blob(0, 0.42, -0.02, 0.2, 0xf6f8f8, 0.78, 1)
    .box(0, 0.42, -0.24, 0.18, 0.09, 0.22, 0x222a30, -0.25, 0, 0)
    .cyl(0, 0.68, 0.16, 0.042, 0.058, 0.44, 0xf8fafa, 6, 0.32, 0, 0)
    .blob(0, 0.9, 0.25, 0.075, 0xf8fafa, 0.9, 1)
    .blob(0, 0.96, 0.25, 0.042, 0xd8322c, 0.65, 0)
    .cone(0, 0.9, 0.4, 0.028, 0.22, 0xe6b64c, 5, 0);
  // 旋转金喙朝前 (+z)
  cr.box(0, 0.89, 0.38, 0.032, 0.032, 0.2, 0xe6b64c, 0.12, 0, 0);
  for (const s of [-1, 1]) {
    cr.box(s * 0.34, 0.48 + spread * 0.18, -0.02, 0.56, 0.045, 0.26, 0xf6f8f8, 0, -s * 0.12, s * spread)
      .box(s * 0.62, 0.52 + spread * 0.28, -0.08, 0.24, 0.038, 0.22, 0x242c34, 0, -s * 0.18, s * (spread + 0.15));
  }
  vb.add(cr, x, y, z, ry);
}

function build() {
  useEnv({ groundH, circles, boxes });
  const group = new THREE.Group(), town = new VB(), glow = new VB(), woods = new VB(), lights = [], R = rng(37043);
  const W = { group, herbs: [], petals: [], smoke: [], motes: [], anim: [], labels: [], lamps: [],
    altar: { x: 0, z: -8.5, r: 1.1 },
    portals: [{ x: 0, z: 22.8, r: 1.7, text: "乘舟返回望潮镇", to: "sea", at: { x: 7, z: 20.8, face: Math.PI } }] };
  group.add(terrainMesh(-36, 36, -38, 35, .5, groundH, color));
  const oceanMat = createPixelWaterMat("sea");
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), oceanMat);
  ocean.rotation.x = -Math.PI / 2; ocean.position.y = -.34; ocean.layers.set(LAYER_FX); group.add(ocean);
  W.anim.push((t) => { oceanMat.uniforms.t.value = t; });
  function circle(x,z,r,tint,alpha,ring = false) {
    const m = new THREE.Mesh(ring ? new THREE.RingGeometry(r - .09, r, 48) : new THREE.CircleGeometry(r, 40), glowMat(tint,alpha));
    m.position.set(x, groundH(x,z) + .17, z); m.rotation.x = -Math.PI / 2;
    m.layers.set(LAYER_FX); group.add(m); return m;
  }
  for (const [x,z,text,h] of [[0,22,"仙岛渡口"], [0,-13,"沧海殿",6], [-15.5,-6,"听潮崖"], [-18.5,-10.5,"听潮石桌"],
    [18.2,8.5,"东礁垂钓台"], [9.5,-4.5,"剑阁东廊 · 坊市"], [-14,-24.5,"海眼温泉"], [0,10.5,"南岸护礁大阵"]]) {
    W.labels.push({ x,z,text,y: groundH(x,z) + (h || 2.9) });
  }

  /* ---------- 1. 沧海殿主殿、汉白玉丹陛栏楯、殿前香炉与飞檐仙鹤 ---------- */
  house(town,glow,0,-15.4,10,5,{ wallH: 3.2, windows: [-3.2,3.2], layers: 5, wall: C.plaster, roofA: 0x2e676d, roofB: 0x235365 });
  for (let i = 0; i < 14; i++) {
    const z = -3 - i * .57;
    town.box(0,groundH(0,z),z,4.8,.22,.57, i % 2 ? 0xede9d8 : 0xd3e0df);
  }
  // 玉阶两侧汉白玉雕花护栏与望柱（纯视觉写入 town/glow，不阻碍行走）
  const hallY = groundH(0, -13);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const pz = -3.4 - i * 1.85, py = groundH(s * 2.55, pz);
      town.boxB(s * 2.55, py, pz, 0.24, 0.78, 0.24, 0xf0eee4)
        .blob(s * 2.55, py + 0.86, pz, 0.14, 0xd9ecea, 1.1, 0);
      if (i < 4) {
        const nz = pz - 0.92, ny = groundH(s * 2.55, nz);
        town.box(s * 2.55, ny + 0.42, nz, 0.12, 0.14, 1.75, 0xe5e6dc);
      }
    }
    // 沧海殿左右飞檐立瑞鹤 + 檐角鎏金镇海风铎
    addJadeCrane(town, s * 4.55, hallY + 3.62, -13.05, s * -0.35, 0.52);
    town.cyl(s * 4.7, hallY + 2.92, -12.75, 0.08, 0.13, 0.24, 0xe0b34a, 6);
    glow.blob(s * 4.7, hallY + 2.76, -12.75, 0.06, 0xffe484);
  }
  // 沧海殿前白玉青铜镇海鼎炉（正对 altar 0, -8.5 北缘点缀）与殿额鎏金匾
  const altY = groundH(0, -9.3);
  town.cyl(0, altY + 0.22, -9.35, 0.44, 0.34, 0.42, 0x3b6e72, 8)
    .box(0, hallY + 3.18, -12.82, 1.9, 0.52, 0.12, 0x223640)
    .box(0, hallY + 3.18, -12.75, 1.72, 0.36, 0.08, 0xe2b64c);
  glow.blob(0, altY + 0.48, -9.35, 0.16, 0x8cf8f0, 0.6, 0);
  W.smoke.push([0, altY + 0.65, -9.35]);

  // 殿顶凌空盘旋灵鹤（LAYER_FX 仙禽瑞影）
  const skyCraneVb = new VB();
  addJadeCrane(skyCraneVb, 0, 0, 0, 0, 0.18);
  const skyCrane = new THREE.Mesh(skyCraneVb.geo(), new THREE.MeshBasicMaterial({ vertexColors: true }));
  skyCrane.layers.set(LAYER_FX);
  group.add(skyCrane);
  W.anim.push((t) => {
    const a = t * 0.38;
    skyCrane.position.set(Math.cos(a) * 5.8, hallY + 6.4 + Math.sin(t * 1.4) * 0.28, -14.2 + Math.sin(a) * 3.8);
    skyCrane.rotation.y = -a;
    skyCrane.rotation.z = 0.16;
  });

  /* ---------- 2. 仙岛内门 · 汉白玉三门飞檐迎仙牌坊（立于护礁阵北侧 z=2.2 作远景仙门，绝不遮挡南岸护礁战场视线；中门净宽 5.6 米） + 渡口双蟠龙白玉华表 ---------- */
  const archZ = 2.2, archY = groundH(0, archZ);
  for (const s of [-1, 1]) {
    // 渡口岸首双汉白玉蟠龙迎仙华表 (x = ±3.45, z = 17.0，纤细高耸不挡视野)
    const hy = groundH(s * 3.45, 17.0);
    town.boxB(s * 3.45, hy, 17.0, 0.56, 0.42, 0.56, 0xdce2de)
      .cyl(s * 3.45, hy + 1.85, 17.0, 0.16, 0.19, 3.1, 0xf2f0e6, 8)
      .box(s * 3.45, hy + 2.95, 17.0, 0.88, 0.12, 0.22, 0xe8e6da)
      .cyl(s * 3.45, hy + 3.48, 17.0, 0.22, 0.2, 0.18, 0xe2b64c, 8);
    glow.blob(s * 3.45, hy + 3.72, 17.0, 0.14, 0x9ef8f2, 1.15, 0);

    // 主玉柱 (x = ±2.82) 与次玉柱 (x = ±4.35) + 抱鼓石底座
    town.boxB(s * 2.82, archY, archZ, 0.48, 0.55, 0.76, 0xd8deda)
      .cyl(s * 2.82, archY + 2.25, archZ, 0.19, 0.21, 4.4, 0xf2f0e6, 8)
      .boxB(s * 4.35, archY, archZ, 0.42, 0.46, 0.64, 0xd8deda)
      .cyl(s * 4.35, archY + 1.75, archZ, 0.16, 0.18, 3.4, 0xebe9de, 8)
      // 次门横梁与碧玉琉璃边檐
      .box(s * 3.58, archY + 3.05, archZ, 1.75, 0.22, 0.28, 0xf0eee4)
      .box(s * 3.62, archY + 3.42, archZ, 2.15, 0.22, 0.88, 0x2e676d, 0, 0, -s * 0.08)
      .box(s * 4.68, archY + 3.56, archZ, 0.36, 0.18, 0.94, 0x3b8488, 0, 0, -s * 0.32);
    // 牌坊悬垂琉璃仙灯
    glow.box(s * 2.42, archY + 3.42, archZ, 0.22, 0.3, 0.22, 0xffd67c);
    glow.box(s * 3.62, archY + 2.75, archZ, 0.18, 0.24, 0.18, 0x8ef6f0);
  }
  // 中门双层额枋 +「蓬莱仙境」鎏金匾额 + 碧色琉璃主飞檐与鎏金宝顶
  town.box(0, archY + 3.82, archZ, 6.2, 0.26, 0.34, 0xf4f2e8)
    .box(0, archY + 4.32, archZ, 6.0, 0.22, 0.3, 0xe6e4d8)
    .box(0, archY + 4.08, archZ, 2.1, 0.56, 0.18, 0x203842)
    .box(0, archY + 4.08, archZ, 1.88, 0.4, 0.22, 0xe6b84c)
    .box(0, archY + 4.66, archZ, 6.8, 0.26, 1.06, 0x2e676d)
    .box(0, archY + 4.92, archZ, 4.6, 0.22, 0.82, 0x235365)
    .blob(0, archY + 5.22, archZ, 0.2, 0xf0c454, 1.25, 0);
  glow.box(0, archY + 4.08, archZ + 0.11, 1.32, 0.18, 0.04, 0x9ef8f2);

  for (const sign of [-1,1]) {
    for (const z of [-10,-4,5,16]) lanternPost(town,glow,lights,sign * 3.1,z,2.4);
    for (let i = 0; i < 5; ++i) town.boxB(sign * 1.95,0,18 + i * 1.5,.19,1.05,.19,C.woodD);
    for (let i = 0; i < 8; ++i) {
      const x = sign * (2.5 + i * 1.6);
      town.box(x,groundH(x,-5),-5,1.4,.09,2.1,0xe1e1d2);
    }
  }
  for (let i = 0; i < 16; ++i) town.box(0,.37,17 + i * .5,4.1,.14,.47,i % 2 ? C.woodL : C.wood);
  town.box(3,.02,22,1.4,.65,3.8,C.woodD).box(3,.38,22,1.24,.08,3.4,C.woodL);
  for (const x of [8,11.6,15.2]) stall(town,x,-7,x === 8 ? 0x168478 : 0x435674);

  /* ---------- 3. 西侧听潮崖：观海迎客苍松、石桌石凳与酒剑仙朱红酒坛玉盏 ---------- */
  const cliffY = groundH(-17.4, -10);
  town.cyl(-17.4, cliffY + .45, -10, .76, .57, .84, 0xc0bca0, 10);
  town.cyl(-17.4, cliffY + 1.04, -10, .12, .2, .32, 0x8e4b2a, 8);
  // 石桌旁三座圆石墩、朱泥酒坛、斜倚红葫芦与两只盈光白玉酒杯（零碰撞新增）
  for (const [ox, oz] of [[-1.08, 0.25], [0.95, 0.45], [-0.15, -1.06]]) {
    const sy = groundH(-17.4 + ox, -10 + oz);
    town.cyl(-17.4 + ox, sy + 0.22, -10 + oz, 0.26, 0.22, 0.44, 0xb5b29a, 8);
  }
  town.blob(-17.15, cliffY + 1.02, -9.82, 0.17, 0xb83428, 1.15, 1)
    .cyl(-17.15, cliffY + 1.2, -9.82, 0.06, 0.08, 0.1, 0xe0b34a, 6);
  glow.cyl(-17.58, cliffY + 0.92, -10.18, 0.06, 0.045, 0.11, 0xa8f8f2, 6)
    .cyl(-17.32, cliffY + 0.92, -10.24, 0.06, 0.045, 0.11, 0xa8f8f2, 6);
  // 崖畔探海迎客古松（直接写入 woods VB，绝不触碰 circles 碰撞表）
  const pyPine = groundH(-20.1, -11.3);
  woods.cyl(-20.1, pyPine + 1.05, -11.3, 0.22, 0.34, 2.2, 0x5c402c, 7, 0.12, 0, 0.28)
    .cyl(-21.1, pyPine + 2.05, -11.0, 0.13, 0.2, 1.8, 0x5c402c, 6, 0.18, 0.2, 0.72)
    .blob(-20.4, pyPine + 2.35, -11.2, 1.05, 0x2e6b54, 0.42, 1)
    .blob(-21.7, pyPine + 2.45, -10.8, 1.18, 0x397d60, 0.38, 1)
    .blob(-19.5, pyPine + 2.68, -11.5, 0.85, 0x468e6c, 0.38, 1);
  W.petals.push([-18.2, cliffY + 2.2, -10.4]);

  /* ---------- 4. 东礁垂钓台：竹编鱼篓与拍岸碎玉浪花白沫环 ---------- */
  const reefY = groundH(18.2, 8.5);
  town.box(19.1, reefY, 8.5, 3.8, .1, 2.9, 0xb2b5a8);
  town.box(19.5, 1.42, 9.4, .055, .055, 3.25, C.woodL, -.19, -.82, 0);
  town.box(20.65, .83, 10.5, .016, 1.48, .016, C.paper);
  // 钓席旁竹鱼篓与青玉酒壶
  town.cyl(18.1, reefY + 0.24, 7.55, 0.18, 0.24, 0.38, 0x9c7b46, 7)
    .cyl(18.1, reefY + 0.45, 7.55, 0.12, 0.18, 0.08, 0x74582e, 7);
  // 孤礁四周拍岸呼吸白沫浪环（LAYER_FX 动态缩放）
  for (let w = 0; w < 3; w++) {
    const surf = new THREE.Mesh(new THREE.RingGeometry(4.1 + w * 0.75, 4.32 + w * 0.75, 36), glowMat(0xdcfbff, 0.34 - w * 0.07));
    surf.rotation.x = -Math.PI / 2;
    surf.position.set(18.4, -0.29 + w * 0.01, 8.5);
    surf.layers.set(LAYER_FX);
    group.add(surf);
    W.anim.push((t) => {
      const ph = (t * 0.55 + w * 0.33) % 1;
      surf.scale.setScalar(0.88 + ph * 0.34);
      surf.material.opacity = Math.sin(ph * Math.PI) * 0.42;
    });
  }
  W.motes.push([19.2, reefY + 0.5, 8.8]);

  /* ---------- 5. 南岸护礁大阵 ---------- */
  circle(0,10.5,5,0x80efff,.68,true); circle(0,10.5,3,0xffdb85,.62,true);
  for (let i = 0; i < 8; ++i) {
    const a = i * Math.PI / 4, x = 5.2 * Math.cos(a), z = 10.5 + 5.2 * Math.sin(a);
    glow.box(x,groundH(x,z)+.16,z,.34,.14,.9,0xfcd990,0,-a,0);
  }

  /* ---------- 6. 后山【海眼温泉】：碧玉汤池、水底流光灵阵、竹笕引泉、氤氲白雾与落花灵气 ---------- */
  const spX = -14, spZ = -24.5, spY = groundH(spX, spZ);
  // 泉底暖玉池壁与青竹引泉槽（纯视觉 VB，保留原两条进池岩缝通路）
  circle(spX, spZ, 3.6, 0x52efe6, .76);
  circle(spX, spZ, 2.45, 0xa6fff8, .38);
  // 泉底 Google Flow 海月灵脉阵纹柔光投影
  const spRune = new THREE.Mesh(
    getRuneDiscGeo(1.0),
    createRuneCircleMat({ palette: "ice", texUrl: VFX_ASSETS.oceanRune.url, rotSpeed: 0.28, fps: 10, pixelGrid: 64, boost: 0.85 })
  );
  spRune.userData.sharedGeo = true;
  spRune.position.set(spX, spY + 0.185, spZ);
  spRune.scale.setScalar(3.15);
  spRune.layers.set(LAYER_FX);
  group.add(spRune);

  // 泉面三道动态荡漾碧波光圈 + 水面漂浮粉白桃花瓣簇
  for (let r = 0; r < 3; r++) {
    const rip = new THREE.Mesh(new THREE.RingGeometry(0.85 + r * 0.85, 0.96 + r * 0.85, 32), glowMat(0xe6ffff, 0.42));
    rip.rotation.x = -Math.PI / 2;
    rip.position.set(spX, spY + 0.2, spZ);
    rip.layers.set(LAYER_FX);
    group.add(rip);
    W.anim.push((t) => {
      const k = (t * 0.42 + r * 0.33) % 1;
      rip.scale.setScalar(0.55 + k * 1.15);
      rip.material.opacity = Math.sin(k * Math.PI) * 0.46;
    });
  }
  // 北侧岩壁青竹引泉流瀑与池畔石灯（零碰撞）
  town.cyl(spX - 1.2, spY + 1.25, spZ - 3.35, 0.1, 0.1, 1.5, 0x5d8c5a, 6, 1.18, 0.25, 0)
    .boxB(spX + 2.85, spY, spZ - 2.1, 0.38, 0.86, 0.38, 0xc8ccc2)
    .cone(spX + 2.85, spY + 1.12, spZ - 2.1, 0.36, 0.32, 0x9aa49c, 6);
  glow.cyl(spX - 1.02, spY + 0.58, spZ - 2.75, 0.055, 0.09, 0.88, 0xb8fff8, 6)
    .box(spX + 2.85, spY + 0.82, spZ - 2.1, 0.22, 0.22, 0.22, 0xffe094);
  for (const [px, pz] of [[-13.1, -23.6], [-15.2, -25.1], [-13.6, -25.8], [-14.9, -23.4]]) {
    glow.blob(px, spY + 0.19, pz, 0.11, 0xffc8dc, 0.3, 0);
  }

  // 泉眼周围留出两条岩缝；双层氤氲白雾在特效层轻柔升腾浮动，不参与碰撞和描边。
  for (let i = 0; i < 12; ++i) {
    const a = i * Math.PI / 6;
    if (i % 3 !== 0) rock(woods, spX + Math.cos(a) * 3.6, spZ + Math.sin(a) * 3.6, .85, R);
    const fog = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 5), glowMat(0xecffff, .125));
    fog.layers.set(LAYER_FX); fog.scale.set(2.35, .54, 1.75); group.add(fog);
    W.anim.push((t) => {
      fog.position.set(
        spX + 2.35 * Math.cos(a + t * .16),
        spY + 1.15 + .58 * Math.sin(a + t * 0.9),
        spZ + 2.35 * Math.sin(a + t * .16)
      );
    });
  }
  // 温泉上空持续飘散暖白水汽、落英花瓣与碧海灵气微粒
  W.smoke.push([spX, spY + 0.45, spZ], [spX - 1.1, spY + 0.45, spZ + 0.9], [spX + 1.2, spY + 0.45, spZ - 0.8]);
  W.petals.push([spX, spY + 1.8, spZ], [spX - 2.2, spY + 2.2, spZ + 1.5]);
  W.motes.push([spX, spY + 0.55, spZ], [spX + 1.4, spY + 0.6, spZ + 1.1], [spX - 1.3, spY + 0.6, spZ - 1.2]);

  for (let i = 0; i < 6; ++i) {
    const x = -9 + i * .45;
    woods.boxB(x,1.3,-28,.58,5+R()*1.5,1.8,C.rock2);
    glow.boxB(x,1.55,-27,.38,4.6+R(),.35, i % 2 ? 0xb3e7ec : 0x7ccbd9);
    W.motes.push([x,1.9,-26.5]);
  }
  for (let i = 0; i < 185; ++i) {
    const x = R()*49-24.5, z = R()*47-27;
    if (edge(x,z) > .94 || Math.abs(x)<5.8 || Math.abs(z+5)<4 || z < -16 || z > 1 && z < 14 && x > 0 || x < -11 && z < -7) continue;
    if (R() < .6) pine(woods,x,z,.65+R()*.7,R); else rock(woods,x,z,.35+R()*.6,R);
  }
  W.motes.push([0,.8,10.5],[-15.5,2.8,-6],[0,2,-9],[0,1.6,16.2]);
  group.add(town.mesh(), woods.mesh(), new THREE.Mesh(glow.geo(), new THREE.MeshBasicMaterial({ vertexColors: true })));
  W.sun = new THREE.DirectionalLight(0xffefd6,2.4); W.sunDir = new THREE.Vector3(-.4,.7,.5).normalize();
  W.hemi = new THREE.HemisphereLight(0xd2ebff,0x748b89,1.45);
  group.add(W.sun,W.sun.target,W.hemi);
  for (const [x,y,z] of lights.slice(0,4)) {
    const l = new THREE.PointLight(0xffb564,4,6,1.7); l.position.set(x,y,z); group.add(l); W.lamps.push(l);
  }
  return W;
}
export const penglaiMap = { id: "penglai", name: "海外 · 蓬莱仙岛", sky: 0xbadfe6, bounds, circles, boxes, groundH, blocked, zoneOf,
  calm: ["仙岛渡口","剑阁坊市","听潮崖","沧海殿","海眼温泉"], spawn: { x: 0, z: -8.5, face: 0 },
  arrive: { x: 0, z: 22, face: Math.PI }, build };
