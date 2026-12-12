// 六大可进阶【身法】专属 128×128 国风高清矢量图标与分阶进化（1~3重）3D 残影/电弧/罡罩/幻身演出模块
// 所有动态网格统一挂载 LAYER_FX 并通过 fx.spawnMesh 确定性生命周期自动释放几何与材质，保证 0 内存泄漏。
import { THREE, VB, LAYER_FX, glowMat } from "./gfx.js";
import { groundH } from "./world.js";
import { getSwordBladeGeo } from "./vfx-meshes.js";

const mkMoveSvg = (body) =>
  "data:image/svg+xml;utf8," +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">${body}</svg>`);

/* ---------- 6 门可进阶身法 128×128 高对比无白底国风图标 ---------- */
export const MOVE_ICONS = {
  // 御风步：清青螺旋流风双羽翼
  ma_wind: mkMoveSvg(
    `<path d="M16,78 C38,76 62,60 88,30 C74,56 52,72 22,86 Z" fill="#8ee7be" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/>` +
    `<path d="M26,98 C54,96 84,78 112,42 C96,74 68,94 34,106 Z" fill="#46c89a" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/>` +
    `<path d="M24,54 C52,48 72,34 94,16" fill="none" stroke="#eafff4" stroke-width="6" stroke-linecap="round"/>` +
    `<circle cx="96" cy="30" r="6" fill="#fff8d6"/><circle cx="108" cy="56" r="4.5" fill="#bfffe0"/>`
  ),
  // 踏雪流云步：冰晶雪莲与穿云剑影
  ma_cloud: mkMoveSvg(
    `<polygon points="64,14 76,44 108,36 86,62 110,88 76,82 64,114 52,82 18,88 42,62 20,36 52,44" fill="#52b8f2" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/>` +
    `<polygon points="64,28 72,50 94,46 78,62 94,78 72,74 64,98 56,74 34,78 50,62 34,46 56,50" fill="#cfeeff"/>` +
    `<polygon points="104,20 112,28 40,100 26,102 28,88" fill="#ffffff" stroke="#1c1816" stroke-width="5" stroke-linejoin="round"/>`
  ),
  // 萤火迷踪步：青碧八卦竹签幻灯与金绿流萤
  ma_maze: mkMoveSvg(
    `<polygon points="64,16 96,36 88,92 64,110 40,92 32,36" fill="#2e7a68" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/>` +
    `<polygon points="64,28 84,42 78,84 64,96 50,84 44,42" fill="#c7f179" stroke="#1c1816" stroke-width="4"/>` +
    `<circle cx="64" cy="62" r="13" fill="#fff8c4"/>` +
    `<circle cx="22" cy="34" r="7" fill="#d8ff7a" stroke="#1c1816" stroke-width="3.5"/>` +
    `<circle cx="106" cy="52" r="6.5" fill="#ffe86e" stroke="#1c1816" stroke-width="3.5"/>` +
    `<circle cx="26" cy="96" r="5.5" fill="#8effb8" stroke="#1c1816" stroke-width="3"/>`
  ),
  // 金刚踏罡冲：琥珀金刚霸体兽首重盾与破阵冲锋波
  ma_bull: mkMoveSvg(
    `<polygon points="64,14 106,34 98,84 64,114 30,84 22,34" fill="#e09a2c" stroke="#1c1816" stroke-width="7" stroke-linejoin="round"/>` +
    `<polygon points="64,26 92,40 86,78 64,98 42,78 36,40" fill="#ffd576" stroke="#1c1816" stroke-width="4"/>` +
    `<path d="M36,44 L64,62 L92,44" fill="none" stroke="#8a3218" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<polygon points="64,46 78,72 64,86 50,72" fill="#fff6cc"/>`
  ),
  // 血影瞬步：幽冥暗红双十字裂空折跃血刃
  ma_shadow: mkMoveSvg(
    `<circle cx="64" cy="64" r="40" fill="#32121a" stroke="#1c1816" stroke-width="6"/>` +
    `<polygon points="20,20 42,28 108,108 86,100" fill="#ff4c3b" stroke="#1c1816" stroke-width="5" stroke-linejoin="round"/>` +
    `<polygon points="108,20 100,42 20,108 28,86" fill="#ff886e" stroke="#1c1816" stroke-width="5" stroke-linejoin="round"/>` +
    `<polygon points="64,42 76,64 64,86 52,64" fill="#ffe6dc"/>`
  ),
  // 九霄雷光遁：璀璨紫金锯齿奔雷闪电
  ma_thunder: mkMoveSvg(
    `<circle cx="64" cy="64" r="44" fill="none" stroke="#9e6bff" stroke-width="6" stroke-dasharray="18 10"/>` +
    `<polygon points="78,10 30,68 60,68 44,118 102,54 70,54" fill="#c89eff" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/>` +
    `<polygon points="74,22 42,63 64,63 53,100 88,58 66,58" fill="#fff2a6"/>`
  )
};

function spawnFxMesh(fx, mesh, opts) {
  mesh.layers.set(LAYER_FX);
  mesh.traverse((o) => { if (o.isMesh) o.layers.set(LAYER_FX); });
  return fx.spawnMesh(mesh, opts);
}

/* 构建 3D 仙门角色立体剪影几何（支持剑仙残影与阿萤卦签幻身） */
function buildCloneVB(kind, cMain, cTrim, cGlow) {
  const v = new VB();
  // 长袍下摆 + 胸腰 + 广袖双臂 + 头冠
  v.cyl(0, 0.42, 0, 0.18, 0.30, 0.78, cMain, 8)
    .cyl(0, 0.06, 0, 0.31, 0.32, 0.06, cTrim, 8)
    .box(0, 0.96, 0, 0.36, 0.38, 0.22, cMain)
    .box(0, 0.80, 0, 0.38, 0.08, 0.24, cTrim)
    .blob(0, 1.34, 0, 0.18, cGlow, 1.05, 1)
    .cyl(0, 1.54, -0.02, 0.07, 0.08, 0.12, cTrim, 7);
  if (kind === "cloud") {
    // 踏雪流云仙姿：左手胸前竖剑指、右手斜后展袖、背后斜悬冰晶仙剑
    v.box(-0.22, 1.04, 0.16, 0.12, 0.34, 0.14, cMain, -0.75, 0, 0.35)
      .box(0.30, 0.96, -0.10, 0.13, 0.38, 0.15, cMain, 0.55, 0, -0.52)
      .box(0.06, 1.18, -0.18, 0.07, 0.96, 0.03, cGlow, 0.12, 0, -0.48)
      .box(-0.08, 1.48, -0.22, 0.20, 0.05, 0.04, cTrim, 0.12, 0, -0.48);
  } else {
    // 萤火迷踪幻身：双手捧卦签筒姿态 + 高马尾飞带
    v.box(-0.16, 1.02, 0.16, 0.11, 0.32, 0.12, cMain, -0.85, 0, 0.38)
      .box(0.16, 1.02, 0.16, 0.11, 0.32, 0.12, cMain, -0.85, 0, -0.38)
      .cyl(0, 1.08, 0.26, 0.065, 0.058, 0.22, cTrim, 8, 0.35, 0, 0)
      .box(0, 1.38, -0.22, 0.10, 0.36, 0.06, cTrim, 0.42, 0, 0);
  }
  return v;
}

/* 构建两点之间的 3D 锯齿奔雷折线电弧网格 */
function buildJaggedBoltVB(len, amp, segs, cCore, cOuter) {
  const v = new VB();
  let px = 0, py = 0.72;
  for (let i = 0; i < segs; i++) {
    const z0 = (i / segs) * len, z1 = ((i + 1) / segs) * len;
    const last = i === segs - 1;
    const nx = last ? 0 : ((i % 2 ? 1 : -1) * (0.22 + ((i * 37) % 10) * 0.025) * amp);
    const ny = last ? 0.72 : (0.72 + ((i % 3) - 1) * 0.18 * amp);
    const mx = (px + nx) * 0.5, my = (py + ny) * 0.5, mz = (z0 + z1) * 0.5;
    const dx = nx - px, dy = ny - py, dz = z1 - z0;
    const sl = Math.hypot(dx, dy, dz) + 0.04;
    const yaw = Math.atan2(dx, dz), pitch = -Math.asin(dy / Math.max(0.01, sl));
    v.box(mx, my, mz, 0.075, 0.075, sl, cCore, pitch, yaw, 0)
      .box(mx, my, mz, 0.15, 0.15, sl * 0.96, cOuter, pitch, yaw, 0.4);
    px = nx; py = ny;
  }
  return v;
}

export function drawMovementVfx(payload) {
  const { fx, id, phase, level = 1, origin, target, face = 0, player } = payload;
  if (!fx || !target) return;
  const tx = target.x, tz = target.z, ty = groundH(tx, tz) + 0.05;
  const ox = origin ? origin.x : tx, oz = origin ? origin.z : tz, oy = groundH(ox, oz) + 0.05;
  const sdx = Math.sin(face), sdz = Math.cos(face);

  // ==================== 1. 御风步 ma_wind ====================
  if (id === "ma_wind") {
    if (phase === "start") {
      // 立体清青双螺旋流风绕足风旋 + 二/三重青羽破风尾迹锥
      const g = new THREE.Group();
      const v = new VB();
      for (let s = 0; s < 2; s++) {
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2.2 + s * Math.PI;
          const r = 0.42 + k * 0.045;
          v.box(Math.cos(a) * r, 0.10 + k * 0.085, Math.sin(a) * r, 0.08, 0.035, 0.28, k % 2 ? 0x8ee7be : 0xd8fff0, 0.22, -a, 0);
        }
      }
      if (level >= 2) {
        for (let w = 0; w < (level >= 3 ? 5 : 3); w++) {
          const off = (w - (level >= 3 ? 2 : 1)) * 0.34;
          v.cone(off, 0.62 + (w % 2) * 0.22, 0.35 + w * 0.28, 0.085, 0.76, w % 2 ? 0x56dba4 : 0xe4fff2, 5, Math.PI / 2, 0, 0);
        }
      }
      const mat = glowMat(0xffffff, 0.82); mat.vertexColors = true;
      g.add(v.mesh(mat, false));
      g.position.set(ox, oy, oz); g.rotation.y = face;
      spawnFxMesh(fx, g, {
        life: 0.34 + level * 0.05, disposeGeo: true,
        update: (_, k) => {
          g.rotation.y = face + k * 4.2;
          g.position.x = ox + sdx * k * (0.9 + level * 0.35);
          g.position.z = oz + sdz * k * (0.9 + level * 0.35);
          g.scale.setScalar(0.88 + k * 0.38);
          mat.opacity = 0.84 * (1 - k * k);
        }
      });
      fx.ring(ox, oy + 0.04, oz, 1.05 + level * 0.18, 0x8ee7be, 0.26, true);
    } else if (phase === "end") {
      fx.ring(tx, ty + 0.04, tz, 1.15 + level * 0.25, 0x8ee7be, 0.28, true);
      fx.sparkle(tx, ty + 0.65, tz, 0xb8ffe0, 4 + level * 4);
      if (level >= 3) {
        // 三重化境：清脆青玉双层剑鸣气环
        const g = new THREE.Group();
        const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.038, 6, 24), glowMat(0x7ef7c4, 0.88));
        const r2 = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.026, 6, 24), glowMat(0xe8fff5, 0.76));
        r1.rotation.x = Math.PI / 2; r2.rotation.set(Math.PI / 2 + 0.28, 0.22, 0);
        g.add(r1, r2); g.position.set(tx, ty + 0.42, tz);
        spawnFxMesh(fx, g, {
          life: 0.38, disposeGeo: true,
          update: (_, k) => {
            g.scale.setScalar(0.65 + k * 1.15);
            g.rotation.y = k * 5.4;
            r1.material.opacity = 0.88 * (1 - k);
            r2.material.opacity = 0.76 * (1 - k);
          }
        });
      }
    }
    return;
  }

  // ==================== 2. 踏雪流云步 ma_cloud ====================
  if (id === "ma_cloud") {
    if (phase === "start") {
      const life = payload.stats?.echo || (level >= 2 ? 2.2 : 1.5);
      const g = new THREE.Group();
      const cloneMat = glowMat(0xffffff, 0.72); cloneMat.vertexColors = true;
      const cloneMesh = buildCloneVB("cloud", 0x6cd0ff, 0xc8f4ff, 0xffffff).mesh(cloneMat, false);
      const baseRing = new THREE.Mesh(new THREE.RingGeometry(0.72, 1.35, 6), glowMat(0x9be4ff, 0.62));
      baseRing.rotation.x = -Math.PI / 2; baseRing.position.y = 0.03;
      g.add(cloneMesh, baseRing);
      // 二/三重：残影周身悬浮旋转六角冰晶雪花簇
      let snow = null;
      if (level >= 2) {
        const sv = new VB();
        const cnt = level >= 3 ? 12 : 8;
        for (let i = 0; i < cnt; i++) {
          const a = (i / cnt) * Math.PI * 2, r = 0.58 + (i % 3) * 0.24;
          sv.box(Math.cos(a) * r, 0.35 + (i % 4) * 0.30, Math.sin(a) * r, 0.075, 0.075, 0.025, 0xffffff, 0.4, a, Math.PI / 4);
        }
        const sm = glowMat(0xdff8ff, 0.88); sm.vertexColors = true;
        snow = sv.mesh(sm, false);
        g.add(snow);
      }
      g.position.set(ox, oy, oz); g.rotation.y = face;
      let snowTick = 0;
      spawnFxMesh(fx, g, {
        life, disposeGeo: true,
        update: (_, k) => {
          cloneMesh.position.y = 0.06 * Math.sin(k * 10);
          baseRing.rotation.z = k * 3.2;
          if (snow) {
            snow.rotation.y = -k * 5.2;
            snow.position.y = -0.18 * (k % 0.5);
          }
          if (level >= 2 && k - snowTick > 0.16) {
            snowTick = k;
            const a = k * 19;
            fx.add({
              x: ox + Math.cos(a) * 0.85, y: oy + 1.35, z: oz + Math.sin(a) * 0.85,
              vx: Math.cos(a) * 0.35, vy: -0.65, vz: Math.sin(a) * 0.35,
              life: 0.45, size: 0.10, color: 0xe8fbff, glow: 1, shrink: true
            });
          }
          const fade = k > 0.78 ? (1 - k) / 0.22 : 1;
          cloneMat.opacity = 0.72 * fade;
          baseRing.material.opacity = 0.58 * fade;
        }
      });
      fx.ring(ox, oy + 0.03, oz, 1.45, 0x91dcff, 0.30, true);
    } else if (phase === "end") {
      fx.ring(tx, ty + 0.04, tz, 1.2 + level * 0.2, 0xb8eeff, 0.26, true);
      fx.sparkle(tx, ty + 0.75, tz, 0xdff8ff, 6 + level * 3);
    } else if (phase === "burst") {
      // 二/三重残影消散：绽放 8 柄立体冰晶飞剑组成的【立体冰莲剑环】
      const g = new THREE.Group();
      const mats = [];
      const count = level >= 3 ? 10 : 8;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const m = glowMat(i % 2 ? 0x8be0ff : 0xe8fbff, 0.92);
        mats.push(m);
        const sw = new THREE.Mesh(getSwordBladeGeo(), m);
        sw.userData.sharedGeo = true;
        sw.rotation.order = "YXZ";
        sw.rotation.set(-0.32, a, 0);
        sw.position.set(Math.sin(a) * 0.45, 0.28, Math.cos(a) * 0.45);
        sw.scale.set(1.05, 1.05, 1.45);
        g.add(sw);
      }
      g.position.set(tx, ty, tz);
      spawnFxMesh(fx, g, {
        life: 0.44, disposeGeo: true,
        update: (_, k) => {
          const r = 0.42 + k * 1.95;
          g.children.forEach((sw, idx) => {
            const a = (idx / count) * Math.PI * 2 + k * 0.9;
            sw.rotation.y = a;
            sw.position.set(Math.sin(a) * r, 0.24 + 0.25 * Math.sin(Math.PI * k), Math.cos(a) * r);
          });
          const op = 0.94 * (1 - k * k);
          for (const m of mats) m.opacity = op;
        }
      });
      fx.ring(tx, ty + 0.05, tz, 2.6, 0x91dcff, 0.42, true);
      fx.sparkle(tx, ty + 0.7, tz, 0xe8fbff, 18);
    }
    return;
  }

  // ==================== 3. 萤火迷踪步 ma_maze ====================
  if (id === "ma_maze") {
    if (phase === "start") {
      const life = payload.stats?.echo || (level >= 2 ? 2.6 : 1.8);
      const g = new THREE.Group();
      const bodyMat = glowMat(0xffffff, 0.78); bodyMat.vertexColors = true;
      const decoyMesh = buildCloneVB("maze", 0x3ad49e, 0xf2cf63, 0xeaffb0).mesh(bodyMat, false);
      // 环绕幻身飞舞的八卦金绿竹签与流萤灯星环
      const orbitV = new VB();
      const slips = level >= 2 ? 8 : 6;
      for (let i = 0; i < slips; i++) {
        const a = (i / slips) * Math.PI * 2;
        orbitV.box(Math.cos(a) * 0.62, 0.85 + (i % 2) * 0.16, Math.sin(a) * 0.62, 0.045, 0.26, 0.02, i % 2 ? 0xffe46b : 0x9effa8, 0.15, -a, 0)
          .blob(Math.cos(a + 0.35) * 0.76, 0.55 + (i % 3) * 0.28, Math.sin(a + 0.35) * 0.76, 0.042, 0xd8ff78);
      }
      const orbitMat = glowMat(0xffffff, 0.9); orbitMat.vertexColors = true;
      const orbit = orbitV.mesh(orbitMat, false);
      const bagua = new THREE.Mesh(new THREE.RingGeometry(0.66, 1.18, 8), glowMat(0xb8f57a, 0.58));
      bagua.rotation.x = -Math.PI / 2; bagua.position.y = 0.03;
      g.add(decoyMesh, orbit, bagua);
      g.position.set(ox, oy, oz); g.rotation.y = face;
      spawnFxMesh(fx, g, {
        life, disposeGeo: true,
        update: (_, k) => {
          decoyMesh.position.y = 0.05 * Math.sin(k * 12);
          orbit.rotation.y = k * 7.5;
          orbit.position.y = 0.08 * Math.cos(k * 10);
          bagua.rotation.z = -k * 3.6;
          const fade = k > 0.82 ? (1 - k) / 0.18 : 1;
          bodyMat.opacity = 0.78 * fade;
          orbitMat.opacity = 0.92 * fade;
          bagua.material.opacity = 0.56 * fade;
        }
      });
      fx.sparkle(ox, oy + 0.85, oz, 0xc7f179, 10);
    } else if (phase === "end") {
      fx.ring(tx, ty + 0.04, tz, 1.15, 0xc7f179, 0.26, true);
      fx.sparkle(tx, ty + 0.8, tz, 0xffe875, 8);
    } else if (phase === "burst") {
      // 幻身碎裂：璀璨翠金八芒因果星爆与致盲闪光球
      const g = new THREE.Group();
      const sv = new VB();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        sv.cone(Math.sin(a) * 0.9, 0.45, Math.cos(a) * 0.9, 0.16, 1.55, i % 2 ? 0xffe978 : 0x8effad, 4, Math.PI / 2, a, 0);
      }
      sv.blob(0, 0.55, 0, 0.52, 0xffffd6);
      const sm = glowMat(0xffffff, 0.94); sm.vertexColors = true;
      g.add(sv.mesh(sm, false));
      g.position.set(tx, ty, tz);
      spawnFxMesh(fx, g, {
        life: 0.42, disposeGeo: true,
        update: (_, k) => {
          g.scale.setScalar(0.55 + k * 1.75);
          g.rotation.y = k * 3.8;
          sm.opacity = 0.95 * (1 - k * k);
        }
      });
      fx.ring(tx, ty + 0.05, tz, 3.5, 0xffe978, 0.44, true);
      fx.sparkle(tx, ty + 0.9, tz, 0xd8ff84, 24);
    }
    return;
  }

  // ==================== 4. 金刚踏罡冲 ma_bull ====================
  if (id === "ma_bull") {
    if (phase === "start") {
      // 重装霸体铁山猛撞：随身跟跑的琥珀金刚八棱气血罡罩 + 破阵冲撞锋锥
      const dur = Math.max(0.26, payload.stats?.dur || 0.28) + 0.12;
      const g = new THREE.Group();
      const v = new VB();
      v.cyl(0, 0.88, 0.08, 0.56, 0.66, 1.42, 0xf2a638, 8)
        .cone(0, 0.86, 0.76, 0.48, 0.78, 0xffe885, 6, Math.PI / 2, 0, 0);
      for (const yBand of [0.35, 0.88, 1.36]) {
        v._push(new THREE.TorusGeometry(0.62, 0.032, 5, 8).rotateX(Math.PI / 2), 0, yBand, 0.06, 0xfff3b2);
      }
      const mat = glowMat(0xffffff, 0.62); mat.vertexColors = true;
      g.add(v.mesh(mat, false));
      g.position.set(ox, oy, oz); g.rotation.y = face;
      let dustTick = 0;
      spawnFxMesh(fx, g, {
        life: dur, disposeGeo: true,
        update: (_, k) => {
          if (player) {
            g.position.set(player.x, groundH(player.x, player.z) + 0.02, player.z);
            g.rotation.y = player.face;
          }
          if (k - dustTick > 0.16) {
            dustTick = k;
            fx.dust(g.position.x, g.position.y + 0.06, g.position.z, 5);
          }
          g.scale.set(1, 1, 0.95 + 0.2 * Math.sin(k * Math.PI));
          mat.opacity = 0.66 * (1 - k * 0.75);
        }
      });
      fx.dust(ox, oy + 0.05, oz, 10);
      fx.ring(ox, oy + 0.04, oz, 1.35, 0xffd576, 0.26, true);
    } else if (phase === "end") {
      fx.dust(tx, ty + 0.06, tz, 10 + level * 4);
      fx.ring(tx, ty + 0.05, tz, 1.6 + level * 0.4, 0xffd576, 0.34, true);
      if (level >= 3) {
        // 三重终点重踏：立体环形崩裂赤金岩块柱
        const g = new THREE.Group();
        const rv = new VB();
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2, r = 1.55 + (i % 2) * 0.35;
          const h = 0.72 + (i % 3) * 0.24;
          rv.cone(Math.sin(a) * r, h * 0.45, Math.cos(a) * r, 0.28, h, i % 2 ? 0xffbe4a : 0x8a542e, 5, -0.28 * Math.cos(a), a, 0.28 * Math.sin(a));
        }
        const rm = glowMat(0xffffff, 0.9); rm.vertexColors = true;
        g.add(rv.mesh(rm, false));
        g.position.set(tx, ty - 0.05, tz);
        spawnFxMesh(fx, g, {
          life: 0.48, disposeGeo: true,
          update: (_, k) => {
            g.scale.y = k < 0.2 ? k / 0.2 : Math.max(0.05, 1 - (k - 0.2) * 0.9);
            rm.opacity = 0.92 * (1 - k * k);
          }
        });
      }
    }
    return;
  }

  // ==================== 5. 血影瞬步 ma_shadow ====================
  if (id === "ma_shadow") {
    const spawnBloodCross = (cx, cy, cz, scale = 1) => {
      const g = new THREE.Group();
      const cv = new VB()
        .box(0, 0.78, 0, 2.35 * scale, 0.11, 0.22, 0xff3b30, 0.22, 0, 0.68)
        .box(0, 0.78, 0, 2.35 * scale, 0.11, 0.22, 0xff3b30, -0.22, 0, -0.68)
        .box(0, 0.78, 0, 2.05 * scale, 0.055, 0.10, 0xffe2d6, 0.22, 0, 0.68)
        .box(0, 0.78, 0, 2.05 * scale, 0.055, 0.10, 0xffe2d6, -0.22, 0, -0.68);
      const cm = glowMat(0xffffff, 0.92); cm.vertexColors = true;
      g.add(cv.mesh(cm, false));
      g.position.set(cx, cy, cz); g.rotation.y = face;
      spawnFxMesh(fx, g, {
        life: 0.34, disposeGeo: true,
        update: (_, k) => {
          g.scale.setScalar(0.75 + k * 0.65);
          cm.opacity = 0.92 * (1 - k * k);
        }
      });
    };
    if (phase === "start") {
      // 起点：暗红黑雾向内急剧坍缩隐没的幽冥漩涡
      const g = new THREE.Group();
      const v = new VB();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        v.cone(Math.cos(a) * 0.82, 0.55, Math.sin(a) * 0.82, 0.16, 0.85, i % 2 ? 0x260912 : 0xd92626, 5, 0.45, -a, 0);
      }
      const m = glowMat(0xffffff, 0.84); m.vertexColors = true;
      g.add(v.mesh(m, false));
      g.position.set(ox, oy, oz);
      spawnFxMesh(fx, g, {
        life: 0.28, disposeGeo: true,
        update: (_, k) => {
          g.scale.setScalar(Math.max(0.08, 1.15 - k * 1.05));
          g.rotation.y = k * 9;
          m.opacity = 0.86 * (1 - k);
        }
      });
      if (level >= 2) spawnBloodCross(ox, oy, oz, 0.95);
    } else if (phase === "end") {
      // 落点：立体 8 瓣幽冥血莲炸现 + 二/三重立体十字血刃
      const g = new THREE.Group();
      const lv = new VB();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        lv.cone(Math.sin(a) * 0.68, 0.34, Math.cos(a) * 0.68, 0.22, 0.92, i % 2 ? 0xff4034 : 0x78101c, 4, 0.68, a, 0);
      }
      const lm = glowMat(0xffffff, 0.88); lm.vertexColors = true;
      g.add(lv.mesh(lm, false));
      g.position.set(tx, ty, tz);
      spawnFxMesh(fx, g, {
        life: 0.36, disposeGeo: true,
        update: (_, k) => {
          g.scale.setScalar(0.6 + k * 1.05);
          g.rotation.y = -k * 3.2;
          lm.opacity = 0.88 * (1 - k * k);
        }
      });
      if (level >= 2) spawnBloodCross(tx, ty, tz, level >= 3 ? 1.18 : 1.0);
      fx.ring(tx, ty + 0.05, tz, 1.4 + level * 0.25, 0xff5442, 0.28, true);
      fx.sparkle(tx, ty + 0.75, tz, 0xff8068, 10 + level * 4);
    }
    return;
  }

  // ==================== 6. 九霄雷光遁 ma_thunder ====================
  if (id === "ma_thunder") {
    if (phase === "start") {
      fx.ring(ox, oy + 0.05, oz, 1.25, 0xc29aff, 0.22, true);
      fx.sparkle(ox, oy + 0.75, oz, 0xfff2a6, 8);
    } else if (phase === "end") {
      // 起落两点之间瞬间贯通一道 3D 锯齿状璀璨紫金奔雷电弧主干！
      const dx = tx - ox, dz = tz - oz, len = Math.hypot(dx, dz);
      if (len > 0.35) {
        const boltMat = glowMat(0xffffff, 0.95); boltMat.vertexColors = true;
        const bolt = buildJaggedBoltVB(len, 1.0, Math.max(5, Math.round(len * 1.8)), 0xfff6b8, 0xb580ff).mesh(boltMat, false);
        bolt.position.set(ox, (oy + ty) * 0.5, oz);
        bolt.rotation.y = Math.atan2(dx, dz);
        spawnFxMesh(fx, bolt, {
          life: 0.30, disposeGeo: true,
          update: (_, k) => {
            bolt.scale.set(1 + 0.25 * Math.sin(k * 45), 1, 1);
            boltMat.opacity = 0.96 * (1 - k * k);
          }
        });
      }
      fx.ring(tx, ty + 0.05, tz, level >= 2 ? 2.6 : 1.4, 0xc29aff, 0.34, true);
      fx.sparkle(tx, ty + 0.8, tz, 0xfff2a6, 10 + level * 5);
      if (level >= 2) {
        fx.thunderStrike(tx, ty, tz, 2.6);
        const rg = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.055, 6, 8), glowMat(0xffe98a, 0.9));
        rg.rotation.x = Math.PI / 2; rg.position.set(tx, ty + 0.14, tz);
        spawnFxMesh(fx, rg, {
          life: 0.38, disposeGeo: true,
          update: (_, k) => {
            rg.scale.setScalar(0.65 + k * 1.25);
            rg.rotation.z = k * 8;
            rg.material.opacity = 0.9 * (1 - k);
          }
        });
      }
    } else if (phase === "net") {
      // 三重二段连闪：两端立起紫金雷霆阵杵，拉出 3 层滋滋跳动的锯齿高压雷网
      const dx = tx - ox, dz = tz - oz, len = Math.max(0.5, Math.hypot(dx, dz));
      const g = new THREE.Group();
      const nv = new VB();
      // 首尾双端雷霆阵杵
      for (const zp of [0, len]) {
        nv.cyl(0, 0.65, zp, 0.08, 0.12, 1.3, 0x7c4dff, 6)
          .blob(0, 1.38, zp, 0.16, 0xfff2a6);
      }
      // 三层交错锯齿高压电弧索 + 竖向雷栅
      for (const [h, col] of [[0.24, 0xb685ff], [0.64, 0xfff2a6], [1.04, 0xd4adff]]) {
        const segs = Math.max(6, Math.round(len * 2));
        let px = 0;
        for (let i = 0; i < segs; i++) {
          const z0 = (i / segs) * len, z1 = ((i + 1) / segs) * len;
          const nx = i === segs - 1 ? 0 : ((i % 2 ? 1 : -1) * 0.14);
          const sl = Math.hypot(nx - px, z1 - z0) + 0.03;
          nv.box((px + nx) * 0.5, h, (z0 + z1) * 0.5, 0.06, 0.05, sl, col, 0, Math.atan2(nx - px, z1 - z0), 0);
          px = nx;
        }
      }
      for (let z = 0.75; z < len - 0.35; z += 0.85) {
        nv.box(0, 0.64, z, 0.05, 0.92, 0.05, 0xc89eff);
      }
      const nm = glowMat(0xffffff, 0.82); nm.vertexColors = true;
      const netMesh = nv.mesh(nm, false);
      g.add(netMesh);
      g.position.set(ox, (oy + ty) * 0.5, oz);
      g.rotation.y = Math.atan2(dx, dz);
      spawnFxMesh(fx, g, {
        life: 2.5, disposeGeo: true,
        update: (_, k) => {
          netMesh.position.x = Math.sin(k * 95) * 0.035;
          nm.opacity = (0.64 + 0.24 * Math.cos(k * 75)) * (k > 0.88 ? (1 - k) / 0.12 : 1);
        }
      });
    }
  }
}
