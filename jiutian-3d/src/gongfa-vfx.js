// 18 门功法高精 3D 技能实体特效模块（整合 Blender 5.3 六大功法 3D 模型 + Google Flow 像素贴图 + 粒子与分重升级）
// 严格遵循内存安全纪律：所有网格开启 LAYER_FX，销毁时安全释放独立材质与非共享几何体，绝不 dispose 共享缓存几何。
import { THREE, LAYER_FX, glowMat } from "./gfx.js";
import { VFX_ASSETS } from "./fx.js";
import { getGongfaMeshGeo } from "./gongfa-meshes.js";
import {
  getSwordBladeGeo, getConeShockGeo, getRuneDiscGeo, getTribulationCloudGeo,
  getCrescentWaveGeo, getBaguaFrameGeo, getIceSpikeClusterGeo, getLotusRingGeo
} from "./vfx-meshes.js";
import { createFlowScrollMat, createRuneCircleMat } from "./vfx-shaders.js";

/** 递归安全销毁 3D 特效组（跳过标记 userData.sharedGeo 的共享缓存几何体，防止误删公共缓存） */
export function disposeFxGroup(scene, obj) {
  if (!obj) return;
  if (scene) scene.remove(obj);
  obj.traverse((ch) => {
    if (!ch.isMesh) return;
    if (ch.geometry && !ch.userData.sharedGeo) ch.geometry.dispose();
    if (ch.material) {
      if (Array.isArray(ch.material)) ch.material.forEach((m) => m.dispose());
      else ch.material.dispose();
    }
  });
}

/** 创建带顶点色的发光半透明实体网格（用于展示 Blender 精雕的多色 3D 功法模型） */
function makeBlenderFxMesh(geoName, { opacity = 0.92, additive = false, emissiveTint = 0xffffff } = {}) {
  const mat = new THREE.MeshBasicMaterial({
    color: emissiveTint,
    vertexColors: true,
    transparent: true,
    opacity,
    depthWrite: !additive && opacity > 0.85,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: THREE.DoubleSide
  });
  const m = new THREE.Mesh(getGongfaMeshGeo(geoName), mat);
  m.userData.sharedGeo = true;
  m.layers.set(LAYER_FX);
  return m;
}

/* ============================================================================
 * 一、剑道 4 门功法特效
 * ============================================================================ */

/** 1. 青云御剑术：凝实青玉巨剑残影 + 连续破风剑气环（圆满 3 重附带左右护翼小剑影） */
export function fxSwordBoltCast(G, x, y, z, yaw, lv) {
  const dx = Math.sin(yaw), dz = Math.cos(yaw);
  G.fx.castSword(x + dx * 0.4, y, z + dz * 0.4, yaw);
  // 2~3 道破空剑气环沿发射方向依次扩开
  const rings = lv >= 3 ? 3 : 2;
  for (let i = 0; i < rings; i++) {
    const rMat = glowMat(lv >= 3 ? 0x9ef6ff : 0xbfe9ff, 0.88);
    const rm = new THREE.Mesh(new THREE.RingGeometry(0.28 + i * 0.14, 0.48 + i * 0.18, 18), rMat);
    rm.position.set(x + dx * (0.65 + i * 0.55), y + 1.05, z + dz * (0.65 + i * 0.55));
    rm.rotation.y = yaw;
    rm.layers.set(LAYER_FX);
    G.fx.spawnMesh(rm, {
      life: 0.28 + i * 0.05, disposeGeo: true,
      update: (f, k) => { rm.scale.setScalar(0.7 + k * 1.45); rMat.opacity = 0.88 * (1 - k); }
    });
  }
}

/** 构造凝实青玉巨剑弹体（供 projectile kind:"custom" 使用：加粗深墨描边 + 荧光青刃 + 灼白剑芯） */
export function buildSwordBoltMesh(lv) {
  const grp = new THREE.Group();
  const sc = lv >= 3 ? 1.55 : lv === 2 ? 1.32 : 1.15;
  const rim = new THREE.Mesh(getSwordBladeGeo(), new THREE.MeshBasicMaterial({ color: 0x18141c, side: THREE.BackSide }));
  rim.scale.set(sc * 1.30, sc * 1.30, sc * 1.40); rim.userData.sharedGeo = true; rim.layers.set(LAYER_FX);
  const outer = new THREE.Mesh(getSwordBladeGeo(), glowMat(lv >= 3 ? 0x56f4ff : 0x7ce8ff, 0.98));
  outer.scale.set(sc * 1.15, sc * 1.15, sc * 1.34); outer.userData.sharedGeo = true; outer.layers.set(LAYER_FX);
  const core = new THREE.Mesh(getSwordBladeGeo(), glowMat(0xffffff, 0.98));
  core.scale.set(sc * 0.56, sc * 0.76, sc * 1.22); core.userData.sharedGeo = true; core.layers.set(LAYER_FX);
  grp.add(rim, outer, core);
  // 圆满 3 重：额外添加两柄伴飞青金剑翼残影
  if (lv >= 3) {
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(getSwordBladeGeo(), glowMat(0xffe680, 0.86));
      wing.scale.set(0.62, 0.62, 0.78);
      wing.position.set(sx * 0.36, 0.05, -0.22);
      wing.userData.sharedGeo = true; wing.layers.set(LAYER_FX);
      grp.add(wing);
    }
  }
  return grp;
}

/** 2. 疾风连环剑：折线突刺青电剑客残影 + 交错闪电剑痕 */
export function fxSwordRushGhost(G, x, y, z, yaw, lv) {
  // 半透明青电剑客轮廓残影（身躯 + 头颅 + 斜举长剑）
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = yaw;
  const col = lv >= 3 ? 0x72f8ff : 0x9ceeff;
  const matBody = glowMat(col, 0.68);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.26), matBody); torso.position.y = 0.92;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), matBody); head.position.y = 1.48;
  const sw = new THREE.Mesh(getSwordBladeGeo(), glowMat(0xffffff, 0.88));
  sw.position.set(0.32, 1.02, 0.45); sw.rotation.set(-0.22, 0.15, 0.45); sw.scale.setScalar(1.25); sw.userData.sharedGeo = true;
  for (const m of [torso, head, sw]) m.layers.set(LAYER_FX);
  grp.add(torso, head, sw);
  G.fx.spawnMesh(grp, {
    life: 0.44, disposeGeo: true,
    update: (f, k) => {
      matBody.opacity = 0.68 * (1 - k);
      sw.material.opacity = 0.88 * (1 - k);
      grp.position.y = y + k * 0.14;
    }
  });
  // 交错青电剑痕光带
  const dx = Math.sin(yaw), dz = Math.cos(yaw);
  const slashMat = glowMat(0xd8fbff, 0.95);
  const streak = new THREE.Mesh(new THREE.PlaneGeometry(0.24, lv >= 3 ? 3.8 : 3.0), slashMat);
  streak.rotation.set(-Math.PI / 2, 0, -yaw);
  streak.position.set(x + dx * 1.4, y + 0.95, z + dz * 1.4);
  streak.layers.set(LAYER_FX);
  G.fx.spawnMesh(streak, {
    life: 0.26, disposeGeo: true,
    update: (f, k) => { slashMat.opacity = 0.95 * (1 - k); streak.scale.set(1 - k * 0.6, 1 + k * 0.35, 1); }
  });
  G.fx.burst(x + dx * 0.8, y + 1.0, z + dz * 0.8, lv >= 3 ? 14 : 9, { color: [0x88f4ff, 0xffffff, 0xc8a4ff], glow: 1, speed: 5.2, life: 0.3, size: 0.1, grav: 0 });
}

/** 3. 寒霜剑阵（持续场域）：六芒冰霜灵阵 + 斜插半透明玄冰巨剑柱 + 旋转冰晶飞剑 */
export function buildFrostZoneGroup(x, y, z, r, lv) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);

  // 双层地面冰霜八卦符阵
  const discMat = createRuneCircleMat({ palette: "ice", texUrl: VFX_ASSETS.thunderRune.url, rotSpeed: 1.2, boost: 1.15 });
  const disc = new THREE.Mesh(getRuneDiscGeo(r), discMat);
  disc.position.y = 0.05; disc.userData.sharedGeo = true; disc.layers.set(LAYER_FX);
  const frameMat = glowMat(0xb6f2ff, 0.78);
  const frame = new THREE.Mesh(getBaguaFrameGeo(r * 0.96), frameMat);
  frame.position.y = 0.09; frame.userData.sharedGeo = true; frame.layers.set(LAYER_FX);
  grp.add(disc, frame);

  // 四周斜插的 4~6 根半透明立体玄冰巨剑柱（倒插大地，寒气森森）
  const pillarCount = lv >= 3 ? 6 : 4;
  const icePillars = [];
  for (let i = 0; i < pillarCount; i++) {
    const a = (i / pillarCount) * Math.PI * 2;
    const pMat = glowMat(i % 2 ? 0x9beeff : 0xd8f8ff, 0.84);
    const sw = new THREE.Mesh(getSwordBladeGeo(), pMat);
    sw.userData.sharedGeo = true;
    sw.scale.set(1.35, 1.35, lv >= 3 ? 2.15 : 1.78);
    // 剑尖朝下斜插地面
    sw.position.set(Math.cos(a) * (r * 0.88), 1.05, Math.sin(a) * (r * 0.88));
    sw.rotation.set(Math.PI / 2 - 0.24, a + Math.PI / 2, 0);
    sw.layers.set(LAYER_FX);
    grp.add(sw);
    icePillars.push(sw);
  }

  // 空中环绕飞舞的 4~6 柄旋转冰晶飞剑
  const orbitWrap = new THREE.Group();
  orbitWrap.position.y = 1.25;
  const orbCnt = lv >= 3 ? 6 : 4;
  for (let i = 0; i < orbCnt; i++) {
    const a = (i / orbCnt) * Math.PI * 2;
    const sm = new THREE.Mesh(getSwordBladeGeo(), glowMat(0xcaf6ff, 0.92));
    sm.userData.sharedGeo = true;
    sm.scale.setScalar(0.95);
    sm.position.set(Math.cos(a) * (r * 0.62), Math.sin(i * 1.4) * 0.25, Math.sin(a) * (r * 0.62));
    sm.rotation.y = -a;
    sm.layers.set(LAYER_FX);
    orbitWrap.add(sm);
  }
  grp.add(orbitWrap);
  grp.userData = { discMat, frame, orbitWrap, icePillars };
  return grp;
}

export function updateFrostZoneGroup(G, z, dt, tNow) {
  const ud = z.mesh.userData;
  if (ud.discMat && ud.discMat.uniforms) { ud.discMat.uniforms.uTime.value = tNow; ud.discMat.uniforms.uProgress.value = 0.35; }
  if (ud.frame) ud.frame.rotation.y += dt * 0.9;
  if (ud.orbitWrap) {
    ud.orbitWrap.rotation.y += dt * 2.8;
    ud.orbitWrap.position.y = 1.22 + Math.sin(tNow * 3.5) * 0.14;
  }
  // 持续飘雪寒雾
  if (Math.random() < dt * 24) {
    const a = Math.random() * Math.PI * 2, rr = Math.random() * z.r;
    G.fx.add({
      x: z.x + Math.cos(a) * rr, y: z.y + 1.8 + Math.random() * 1.4, z: z.z + Math.sin(a) * rr,
      vx: (Math.random() - 0.5) * 0.6, vy: -1.1 - Math.random() * 0.6, vz: (Math.random() - 0.5) * 0.6,
      life: 0.95, size: 0.08 + Math.random() * 0.05, color: 0xe6fbff, color2: 0x7cd8ff, glow: 1, sway: 1.5, shrink: true
    });
  }
}

/** 4. 万剑归宗：主角头顶浮现金色剑印阵图 + 高空悬停剑阵齐指 → 暴雨倾泻插地留剑影 */
export function fxSwordRainCast(G, heroPos, cx, cy, cz, r, lv, onWaveHit) {
  // 主角头顶金色八卦剑印阵图
  const sealGrp = new THREE.Group();
  sealGrp.position.set(heroPos.x, heroPos.y + 2.75, heroPos.z);
  const fMat = glowMat(0xffe478, 0.95);
  const frame = new THREE.Mesh(getBaguaFrameGeo(lv >= 3 ? 2.0 : 1.6), fMat);
  frame.userData.sharedGeo = true; frame.layers.set(LAYER_FX);
  const dMat = createRuneCircleMat({ palette: "gold", texUrl: VFX_ASSETS.thunderRune.url, rotSpeed: -2.4, boost: 1.25 });
  const disc = new THREE.Mesh(getRuneDiscGeo(lv >= 3 ? 1.85 : 1.45), dMat);
  disc.userData.sharedGeo = true; disc.layers.set(LAYER_FX);
  sealGrp.add(frame, disc);
  G.fx.spawnMesh(sealGrp, {
    life: 1.25, sharedGeo: true,
    update: (f, k) => {
      if (dMat.uniforms) { dMat.uniforms.uTime.value = f.t; dMat.uniforms.uProgress.value = k; }
      sealGrp.rotation.y = k * 3.8;
      const sc = k < 0.16 ? 0.3 + (k / 0.16) * 0.8 : (k > 0.8 ? 1.1 * (1 - (k - 0.8) / 0.2) : 1.1);
      sealGrp.scale.setScalar(Math.max(0.01, sc));
      fMat.opacity = 0.95 * (1 - Math.max(0, (k - 0.7) / 0.3));
    }
  });

  // 落点金色法阵 + 高空万剑悬停齐指后再如暴雨坠落插地留影
  G.fx.runeCircle(cx, cy, cz, r * 1.18, 1.35, { palette: "gold", texUrl: VFX_ASSETS.thunderRune.url, rotSpeed: 2.2 });
  const swordCount = lv >= 3 ? 18 : lv === 2 ? 14 : 11;
  for (let k = 0; k < swordCount; k++) {
    const a = (k / swordCount) * Math.PI * 2 + Math.random() * 0.35;
    const rad = Math.sqrt(Math.random()) * r * 0.92;
    const tx = cx + Math.cos(a) * rad, tz = cz + Math.sin(a) * rad, ty = G.groundH(tx, tz);
    const delay = 0.16 + (k / swordCount) * 0.52;
    const col = k % 3 === 0 ? 0xffe478 : 0xbef4ff;
    const swMat = glowMat(col, 0.95);
    const sw = new THREE.Mesh(getSwordBladeGeo(), swMat);
    sw.userData.sharedGeo = true;
    sw.scale.set(0.95, 0.95, lv >= 3 ? 1.48 : 1.25);
    sw.position.set(tx, ty + 6.8, tz);
    // 剑尖笔直朝下指向落点
    sw.rotation.set(Math.PI / 2, a, 0);
    sw.layers.set(LAYER_FX);
    let struck = false;
    G.fx.spawnMesh(sw, {
      life: delay + 0.68, sharedGeo: true,
      update: (f) => {
        if (f.t < delay) {
          // 天际悬停震颤齐指锁定目标
          const u = f.t / Math.max(0.01, delay);
          sw.position.y = ty + 6.4 + Math.sin(f.t * 28 + k) * 0.12;
          swMat.opacity = Math.min(0.95, u * 1.6);
        } else {
          const dropT = Math.min(1, (f.t - delay) / 0.14);
          sw.position.y = THREE.MathUtils.lerp(ty + 6.4, ty + 0.48, dropT * dropT);
          if (dropT >= 1 && !struck) {
            struck = true;
            G.fx.ring(tx, ty + 0.08, tz, 0.92, col, 0.22, true);
            G.fx.sparkle(tx, ty + 0.4, tz, col, 5);
          }
          // 插地后保留半透明剑影渐隐
          const fade = Math.max(0, (f.t - delay - 0.14) / 0.54);
          swMat.opacity = 0.95 * (1 - fade);
        }
      }
    });
  }
  if (onWaveHit) G.fx.schedule(0.32, onWaveHit);
}

/* ============================================================================
 * 二、刀道 3 门功法特效
 * ============================================================================ */

/** 5. 断岳刀法：贴地犁出碎石火沟的立体赤金新月刀罡 */
export function fxSaberWaveLaunch(G, x, y, z, dx, dz, lv, onHitTest) {
  const yaw = Math.atan2(dx, dz);
  G.fx.slashArc(x, y, z, yaw, { palette: "fire", radius: lv >= 3 ? 3.3 : 2.85, arc: Math.PI * 1.15, life: 0.28 });
  G.fx.moltenSlash(x + dx * 0.5, y, z + dz * 0.5, yaw, { length: lv >= 3 ? 4.2 : 3.2, life: 0.72 });
  let stepAcc = 0;
  G.fx.projectile({
    kind: "crescent", scale: lv >= 3 ? 1.68 : lv === 2 ? 1.45 : 1.28, tilt: 0.06,
    x: x + dx * 0.9, y: y + 0.55, z: z + dz * 0.9, dx, dz, speed: 15.2, life: 0.72, h: 0.45,
    color: lv >= 3 ? 0xff9e38 : 0xff6e2a,
    pierce: 10, hitSet: new Set(),
    onUpdate(p, dt) {
      stepAcc += dt;
      if (stepAcc >= 0.06) {
        stepAcc = 0;
        const px = p.g.position.x, pz = p.g.position.z, py = G.groundH(px, pz);
        // 贴地犁出灼热碎石与火星沟
        G.fx.burst(px, py + 0.12, pz, 4, { color: [0xffe066, 0xff5a18, 0x5c3e2e], glow: 1, speed: 3.4, life: 0.32, size: 0.11, grav: 10, up: 1.6 });
        if (Math.random() < 0.6) G.fx.ring(px, py + 0.06, pz, 0.85, 0xff7a28, 0.2, true);
      }
    },
    hitTest: onHitTest
  });
}

/** 6. 狂风旋刀诀：围绕主角高速自转的 Blender 双层赤焰龙卷刀轮 3D 网格 + 火星甩尾 */
export function fxSaberSpinTornado(G, dur, lv) {
  const grp = new THREE.Group();
  const tornado = makeBlenderFxMesh("bladeTornado", { opacity: 0.92, additive: true, emissiveTint: lv >= 3 ? 0xffd27a : 0xffa652 });
  const sc = lv >= 3 ? 1.15 : 0.98;
  tornado.scale.setScalar(sc);
  // 内层旋风流光柱增强立体压迫感
  const vMat = createFlowScrollMat({ palette: "fire", scroll: [2.8, -3.5], scale: [3.0, 2.0], fps: 14, pixelGrid: 30, edgeFadeU: 0, edgeFadeV: 0.22, boost: 1.15 });
  const vCyl = new THREE.Mesh(new THREE.CylinderGeometry(1.75 * sc, 0.72 * sc, 1.85, 16, 1, true), vMat);
  vCyl.position.y = 0.95; vCyl.layers.set(LAYER_FX);
  grp.add(tornado, vCyl);
  grp.position.set(G.P.x, G.P.y, G.P.z);
  G.fx.spawnMesh(grp, {
    life: dur, disposeGeo: false,
    update: (f, k, dt) => {
      if (vMat.uniforms) { vMat.uniforms.uTime.value = f.t; vMat.uniforms.uProgress.value = k; }
      grp.position.set(G.P.x, G.P.y, G.P.z);
      tornado.rotation.y += dt * (lv >= 3 ? 15.5 : 12.5);
      vCyl.rotation.y -= dt * 8.5;
      if (k > 0.82) tornado.material.opacity = 0.92 * (1 - (k - 0.82) / 0.18);
      // 高速甩尾火星
      if (Math.random() < 0.85) {
        const a = Math.random() * Math.PI * 2, rr = 1.95 * sc;
        G.fx.add({
          x: G.P.x + Math.cos(a) * rr, y: G.P.y + 0.5 + Math.random() * 0.9, z: G.P.z + Math.sin(a) * rr,
          vx: -Math.sin(a) * 5.2, vy: 1.2 + Math.random() * 1.4, vz: Math.cos(a) * 5.2,
          life: 0.32, size: 0.11, color: 0xffe478, color2: 0xd82812, glow: 1, shrink: true
        });
      }
    }
  });
  // 销毁非共享的 vCyl 几何体避免泄漏
  G.fx.schedule(dur + 0.05, () => { vCyl.geometry.dispose(); });
}

/** 7. 血煞燃魂斩：巨型立体暗红黑焰十字裂空刀芒 + 命中血色灵珠弧线飞回主角体内吸血 */
export function fxSaberBloodCross(G, x, y, z, yaw, lv) {
  const dx = Math.sin(yaw), dz = Math.cos(yaw);
  const cx = x + dx * 1.55, cy = y + 1.05, cz = z + dz * 1.55;
  const grp = new THREE.Group();
  grp.position.set(cx, cy, cz);
  grp.rotation.y = yaw;
  const sc = lv >= 3 ? 1.85 : 1.52;
  // 交叉两道巨型暗红/黑焰立体新月刃构成裂空十字刀芒
  const m1 = new THREE.Mesh(getCrescentWaveGeo({ radius: 1.45, width: 0.65, thickness: 0.22 }), glowMat(0xd81828, 0.95));
  m1.rotation.z = 0.76; m1.scale.setScalar(sc); m1.userData.sharedGeo = true; m1.layers.set(LAYER_FX);
  const m2 = new THREE.Mesh(getCrescentWaveGeo({ radius: 1.45, width: 0.65, thickness: 0.22 }), glowMat(0xff4232, 0.92));
  m2.rotation.z = -0.76; m2.scale.setScalar(sc); m2.userData.sharedGeo = true; m2.layers.set(LAYER_FX);
  const c1 = new THREE.Mesh(getCrescentWaveGeo({ radius: 1.42, width: 0.34, thickness: 0.1 }), glowMat(0x220408, 0.85));
  c1.rotation.z = 0.76; c1.scale.setScalar(sc * 1.04); c1.userData.sharedGeo = true; c1.layers.set(LAYER_FX);
  const c2 = new THREE.Mesh(getCrescentWaveGeo({ radius: 1.42, width: 0.34, thickness: 0.1 }), glowMat(0x220408, 0.85));
  c2.rotation.z = -0.76; c2.scale.setScalar(sc * 1.04); c2.userData.sharedGeo = true; c2.layers.set(LAYER_FX);
  grp.add(c1, c2, m1, m2);
  G.fx.spawnMesh(grp, {
    life: 0.42, sharedGeo: true,
    update: (f, k) => {
      const grow = 0.55 + Math.sin(Math.min(1, k * 1.4) * Math.PI * 0.65) * 0.75;
      grp.scale.setScalar(grow);
      grp.position.x = cx + dx * k * 1.1; grp.position.z = cz + dz * k * 1.1;
      const op = 1 - Math.max(0, (k - 0.35) / 0.65);
      m1.material.opacity = 0.95 * op; m2.material.opacity = 0.92 * op;
      c1.material.opacity = c2.material.opacity = 0.82 * op;
    }
  });
  G.fx.slashArc(x, y, z, yaw, { palette: "blood", radius: 3.1, arc: Math.PI * 1.15, tilt: 0.52, life: 0.3 });
  G.fx.slashArc(x, y, z, yaw, { palette: "abyss", radius: 3.1, arc: Math.PI * 1.15, dir: -1, tilt: -0.52, life: 0.3 });
  G.fx.flashLight(cx, cy + 0.5, cz, 0xff2432, 7.2, 11, 0.34);
}

/** 血煞吸血灵珠：从受创敌人处飞出 2~3 颗发光血色灵珠，沿抛物弧线精准钻回主角体内 */
export function fxBloodDrainOrb(G, fromX, fromY, fromZ, count = 2) {
  for (let i = 0; i < count; i++) {
    const oMat = glowMat(i === 0 ? 0xff2842 : 0xff7088, 0.96);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 1), oMat);
    orb.position.set(fromX, fromY + 0.95, fromZ);
    orb.layers.set(LAYER_FX);
    const side = (i % 2 === 0 ? 1 : -1) * (0.75 + Math.random() * 0.6);
    const lift = 1.1 + Math.random() * 0.75;
    G.fx.spawnMesh(orb, {
      life: 0.48 + i * 0.08, disposeGeo: true,
      update: (f, k) => {
        const px = G.P.x, py = G.P.y + 1.0, pz = G.P.z;
        const dx = px - fromX, dz = pz - fromZ, d = Math.hypot(dx, dz) || 1;
        const nx = -dz / d, nz = dx / d;
        const arc = Math.sin(k * Math.PI);
        orb.position.set(
          THREE.MathUtils.lerp(fromX, px, k) + nx * side * arc,
          THREE.MathUtils.lerp(fromY + 0.95, py, k) + lift * arc,
          THREE.MathUtils.lerp(fromZ, pz, k) + nz * side * arc
        );
        orb.rotation.set(f.t * 8, f.t * 10, 0);
        orb.scale.setScalar(1.15 - k * 0.45);
        if (Math.random() < 0.7) G.fx.add({ x: orb.position.x, y: orb.position.y, z: orb.position.z, vx: 0, vy: 0.2, vz: 0, life: 0.2, size: 0.08, color: 0xff364c, glow: 1, shrink: true });
        if (k > 0.94) G.fx.sparkle(px, py, pz, 0xff4c66, 4);
      }
    });
  }
}

/* ============================================================================
 * 三、养剑葫 3 门功法特效
 * ============================================================================ */

/** 8. 灵剑护主诀：3~5 柄剑尖朝外环绕飞剑 + 双层流光剑轨环 */
export function buildOrbitSwordsGroup(cnt, lv) {
  const grp = new THREE.Group();
  const col = lv >= 3 ? 0xffe478 : 0x9cf0ff;
  const swords = [];
  for (let i = 0; i < cnt; i++) {
    const swGrp = new THREE.Group();
    const blade = new THREE.Mesh(getSwordBladeGeo(), glowMat(col, 0.96));
    blade.scale.set(0.86, 0.86, 1.12); blade.userData.sharedGeo = true; blade.layers.set(LAYER_FX);
    const core = new THREE.Mesh(getSwordBladeGeo(), glowMat(0xffffff, 0.9));
    core.scale.set(0.42, 0.56, 1.0); core.userData.sharedGeo = true; core.layers.set(LAYER_FX);
    swGrp.add(blade, core);
    grp.add(swGrp);
    swords.push(swGrp);
  }
  // 双道流光剑轨环
  const r1 = new THREE.Mesh(new THREE.TorusGeometry(2.02, 0.032, 6, 36), glowMat(col, 0.56));
  r1.rotation.x = Math.PI / 2; r1.layers.set(LAYER_FX);
  const r2 = new THREE.Mesh(new THREE.TorusGeometry(1.86, 0.018, 5, 32), glowMat(0xffffff, 0.42));
  r2.rotation.x = Math.PI / 2; r2.position.y = 0.1; r2.layers.set(LAYER_FX);
  grp.add(r1, r2);
  grp.userData = { swords, r1, r2 };
  return grp;
}

/** 9. 剑气倾城：头顶倾斜浮现 Blender 巨型养剑葫虚影，葫口喷涌十余柄流光飞剑轰炸 */
export function fxGourdStormCast(G, heroPos, tx, tz, lv) {
  const yaw = Math.atan2(tx - heroPos.x, tz - heroPos.z);
  const dx = Math.sin(yaw), dz = Math.cos(yaw);
  const grp = new THREE.Group();
  grp.position.set(heroPos.x - dx * 0.4, heroPos.y + 3.25, heroPos.z - dz * 0.4);
  grp.rotation.y = yaw;
  const gourd = makeBlenderFxMesh("giantGourd", { opacity: 0.9, additive: false, emissiveTint: lv >= 3 ? 0xffe4b8 : 0xffd2c2 });
  // 葫口向前下方倾斜对准敌群
  gourd.rotation.x = 1.18;
  gourd.scale.setScalar(lv >= 3 ? 1.12 : 0.94);
  const mouthRing = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.72, 18), glowMat(lv >= 3 ? 0xffe678 : 0x9cf0ff, 0.88));
  mouthRing.position.set(0, 0.48, 1.15);
  mouthRing.layers.set(LAYER_FX);
  grp.add(gourd, mouthRing);
  G.fx.spawnMesh(grp, {
    life: 1.25, disposeGeo: false,
    update: (f, k) => {
      const env = k < 0.16 ? k / 0.16 : (k > 0.78 ? (1 - k) / 0.22 : 1);
      grp.scale.setScalar(0.35 + env * 0.75);
      gourd.rotation.y = f.t * 1.4;
      mouthRing.rotation.z = f.t * 6.5;
      mouthRing.scale.setScalar(0.85 + Math.sin(f.t * 18) * 0.18);
      gourd.material.opacity = 0.9 * env;
      mouthRing.material.opacity = 0.88 * env;
    }
  });
  G.fx.schedule(1.3, () => { mouthRing.geometry.dispose(); });
  // 返回葫口世界坐标供飞剑精准自葫口喷射而出
  return {
    mx: heroPos.x + dx * 0.85,
    my: heroPos.y + 3.45,
    mz: heroPos.z + dz * 0.85
  };
}

/** 10. 斩仙飞剑引：Blender 鎏金古篆斩仙巨剑（带金色雷纹光翼）贯日穿刺 + 爆开金色剑莲 */
export function buildSlaySwordMesh(lv) {
  const grp = new THREE.Group();
  const sword = makeBlenderFxMesh("slaySword", { opacity: 0.96, additive: false, emissiveTint: 0xfff8dc });
  const sc = lv >= 3 ? 1.22 : 1.02;
  sword.scale.setScalar(sc);
  const aura = makeBlenderFxMesh("slaySword", { opacity: 0.42, additive: true, emissiveTint: 0xffe066 });
  aura.scale.setScalar(sc * 1.12);
  grp.add(sword, aura);
  return grp;
}

export function fxSlaySwordLotusBloom(G, x, y, z, lv) {
  const sc = lv >= 3 ? 1.48 : 1.18;
  const lMat = glowMat(0xffe26a, 0.95);
  const lotus = new THREE.Mesh(getLotusRingGeo({ petals: 10, innerR: 0.42, outerR: 2.1, height: 1.25 }), lMat);
  lotus.position.set(x, y + 0.08, z); lotus.userData.sharedGeo = true; lotus.layers.set(LAYER_FX);
  G.fx.spawnMesh(lotus, {
    life: 0.72, sharedGeo: true,
    update: (f, k) => {
      const e = 1 - (1 - k) * (1 - k);
      lotus.scale.set(sc * (0.4 + e * 0.95), sc * (0.3 + Math.sin(k * Math.PI) * 1.15), sc * (0.4 + e * 0.95));
      lotus.rotation.y = k * 2.2;
      lMat.opacity = 0.95 * (1 - Math.max(0, (k - 0.4) / 0.6));
    }
  });
  G.fx.baguaSkyStrike(x, y, z, 2.8 * sc * 0.85, { palette: "gold", color: 0xffe478, life: 0.78 });
  G.fx.burst(x, y + 1.0, z, 24, { color: [0xfff6c2, 0xffd24a, 0x8cf6ff], glow: 1, speed: 6.5, life: 0.56, size: 0.14, grav: 5, up: 1.8 });
}

/* ============================================================================
 * 四、五行术法 4 门功法特效
 * ============================================================================ */

/** 11. 玄冰寒岚：多层立体冰凌尖刺簇破土而出 + 寒霜冰雾 */
export function fxMageIceSpikes(G, x, y, z, r, lv) {
  const clusters = lv >= 3 ? 4 : 3;
  for (let i = 0; i < clusters; i++) {
    const a = (i / clusters) * Math.PI * 2 + 0.3;
    const dist = i === 0 ? 0 : r * 0.48;
    const sx = x + Math.cos(a) * dist, sz = z + Math.sin(a) * dist, sy = G.groundH(sx, sz);
    const sc = (i === 0 ? 1.35 : 0.92) * (lv >= 3 ? 1.18 : 1.0);
    const iMat = new THREE.MeshLambertMaterial({ color: i === 0 ? 0x9ceeff : 0x76d4ff, emissive: 0x2a6890, flatShading: true, transparent: true, opacity: 0.9 });
    const spikes = new THREE.Mesh(getIceSpikeClusterGeo(1.0), iMat);
    spikes.position.set(sx, sy, sz);
    spikes.rotation.y = a;
    spikes.userData.sharedGeo = true; spikes.layers.set(LAYER_FX);
    G.fx.spawnMesh(spikes, {
      life: 1.05, sharedGeo: true,
      update: (f, k) => {
        const pop = k < 0.14 ? k / 0.14 : 1;
        spikes.scale.set(sc, sc * (0.1 + pop * 0.95), sc);
        if (k > 0.65) iMat.opacity = 0.9 * (1 - (k - 0.65) / 0.35);
      }
    });
  }
  G.fx.runeCircle(x, y, z, r * 1.1, 0.85, { palette: "ice", texUrl: VFX_ASSETS.thunderRune.url, rotSpeed: -1.6 });
  G.fx.burst(x, y + 0.5, z, lv >= 3 ? 28 : 18, { color: [0xe6fbff, 0x7cd8ff, 0xffffff], glow: 1, speed: 4.8, life: 0.68, size: 0.14, grav: 2, up: 1.6 });
  G.fx.flashLight(x, y + 1.2, z, 0x8ef0ff, 6.2, 10, 0.42);
}

/** 12. 三昧真火环：周身绽放立体火焰莲花震退圈（火鸦在 gongfa.js 中由 kind:"flamecrow" 齐射） */
export function fxMageFireLotus(G, x, y, z, r, lv) {
  const lMat = glowMat(0xff6e20, 0.94);
  const lotus = new THREE.Mesh(getLotusRingGeo({ petals: lv >= 3 ? 10 : 8, innerR: 0.55, outerR: r * 0.92, height: 1.15 }), lMat);
  lotus.position.set(x, y + 0.06, z); lotus.userData.sharedGeo = true; lotus.layers.set(LAYER_FX);
  const innerMat = glowMat(0xffe478, 0.88);
  const inner = new THREE.Mesh(getLotusRingGeo({ petals: 8, innerR: 0.35, outerR: r * 0.62, height: 0.85 }), innerMat);
  inner.position.set(x, y + 0.08, z); inner.rotation.y = Math.PI / 8; inner.userData.sharedGeo = true; inner.layers.set(LAYER_FX);
  G.fx.spawnMesh(lotus, {
    life: 0.62, sharedGeo: true,
    update: (f, k) => {
      const sc = 0.35 + (1 - (1 - k) * (1 - k)) * 0.95;
      lotus.scale.set(sc, 0.4 + Math.sin(k * Math.PI) * 1.1, sc);
      lotus.rotation.y = k * 1.8;
      lMat.opacity = 0.94 * (1 - k * k);
    }
  });
  G.fx.spawnMesh(inner, {
    life: 0.56, sharedGeo: true,
    update: (f, k) => {
      const sc = 0.3 + (1 - (1 - k) * (1 - k)) * 1.0;
      inner.scale.set(sc, 0.3 + Math.sin(k * Math.PI) * 1.2, sc);
      inner.rotation.y = -k * 2.4;
      innerMat.opacity = 0.88 * (1 - k);
    }
  });
  G.fx.ring(x, y + 0.14, z, r * 1.15, 0xff7828, 0.4, true);
  G.fx.flashLight(x, y + 1.4, z, 0xff6a1a, 7.5, 11, 0.4);
}

/** 13. 五雷正法：高空乌云雷阵盘压顶 + 焦黑地面电弧残响 */
export function fxMageThunderCloud(G, x, y, z, r, lv) {
  const cMat = createFlowScrollMat({ palette: "cloud", scroll: [1.4, -0.9], scale: [3.0, 2.0], fps: 12, pixelGrid: 32, edgeFadeU: 0, edgeFadeV: 0.24, boost: 1.08 });
  const cloud = new THREE.Mesh(getTribulationCloudGeo({ innerR: 0.55, outerR: r * 1.25, height: 1.1 }), cMat);
  cloud.position.set(x, y + 4.35, z); cloud.userData.sharedGeo = true; cloud.layers.set(LAYER_FX);
  G.fx.spawnMesh(cloud, {
    life: 1.35, sharedGeo: true,
    update: (f, k) => {
      if (cMat.uniforms) { cMat.uniforms.uTime.value = f.t; cMat.uniforms.uProgress.value = k; }
      cloud.rotation.y = k * 3.4;
    }
  });
  const fMat = glowMat(lv >= 3 ? 0xffe478 : 0xd29aff, 0.92);
  const frame = new THREE.Mesh(getBaguaFrameGeo(r * 0.9), fMat);
  frame.position.set(x, y + 3.65, z); frame.userData.sharedGeo = true; frame.layers.set(LAYER_FX);
  G.fx.spawnMesh(frame, {
    life: 1.25, sharedGeo: true,
    update: (f, k) => { frame.rotation.y = -k * 4.2; fMat.opacity = 0.92 * (1 - Math.max(0, (k - 0.72) / 0.28)); }
  });
  // 地面焦黑电痕（随时间渐隐）
  const scorchMat = new THREE.MeshBasicMaterial({ color: 0x16121a, transparent: true, opacity: 0.62, depthWrite: false });
  const scorch = new THREE.Mesh(new THREE.CircleGeometry(r * 0.72, 18), scorchMat);
  scorch.rotation.x = -Math.PI / 2; scorch.position.set(x, y + 0.04, z); scorch.layers.set(LAYER_FX);
  G.fx.spawnMesh(scorch, {
    life: 1.6, disposeGeo: true,
    update: (f, k) => { scorchMat.opacity = 0.62 * (1 - Math.max(0, (k - 0.5) / 0.5)); }
  });
}

/** 14. 青木回春阵（持续场域）：翠玉医道灵阵 + 动态生长立体发光青藤与灵草 + 飘升光瓣 */
export function buildWoodZoneGroup(x, y, z, r, lv) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);

  const discMat = createRuneCircleMat({ palette: "wood", texUrl: VFX_ASSETS.thunderRune.url, rotSpeed: 0.9, boost: 1.15 });
  const disc = new THREE.Mesh(getRuneDiscGeo(r), discMat);
  disc.position.y = 0.05; disc.userData.sharedGeo = true; disc.layers.set(LAYER_FX);
  const frame = new THREE.Mesh(getBaguaFrameGeo(r * 0.92), glowMat(0x78f8a8, 0.74));
  frame.position.y = 0.08; frame.userData.sharedGeo = true; frame.layers.set(LAYER_FX);
  grp.add(disc, frame);

  // 动态生长的 4~6 根立体螺旋发光青藤与灵草叶簇
  const vineCount = lv >= 3 ? 6 : 4;
  const vines = [];
  for (let i = 0; i < vineCount; i++) {
    const a = (i / vineCount) * Math.PI * 2;
    const vg = new THREE.Group();
    vg.position.set(Math.cos(a) * (r * 0.78), 0, Math.sin(a) * (r * 0.78));
    vg.rotation.y = a;
    // 主藤蔓茎干（倾斜螺旋上扬）
    const stemMat = glowMat(0x52e88a, 0.88);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.068, 1.35, 6), stemMat);
    stem.position.y = 0.65; stem.rotation.z = 0.22; stem.layers.set(LAYER_FX);
    // 3 片翠绿灵草叶片
    const leafMat = glowMat(0xa6ffbe, 0.92);
    for (let j = 0; j < 3; j++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 4), leafMat);
      leaf.position.set((j % 2 ? 1 : -1) * 0.14, 0.38 + j * 0.34, 0.06);
      leaf.rotation.set(0.35, j * 1.8, (j % 2 ? -1 : 1) * 0.82);
      leaf.layers.set(LAYER_FX);
      vg.add(leaf);
    }
    // 顶端灵花芽
    const bud = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), glowMat(0xfff4a8, 0.95));
    bud.position.set(-0.14, 1.32, 0); bud.layers.set(LAYER_FX);
    vg.add(stem, bud);
    vg.scale.set(0.01, 0.01, 0.01);
    grp.add(vg);
    vines.push(vg);
  }
  grp.userData = { discMat, frame, vines, age: 0 };
  return grp;
}

export function updateWoodZoneGroup(G, z, dt, tNow) {
  const ud = z.mesh.userData;
  ud.age += dt;
  if (ud.discMat && ud.discMat.uniforms) { ud.discMat.uniforms.uTime.value = tNow; ud.discMat.uniforms.uProgress.value = 0.35; }
  if (ud.frame) ud.frame.rotation.y -= dt * 0.75;
  const grow = Math.min(1, ud.age / 0.55);
  const gEase = 1 - (1 - grow) * (1 - grow);
  for (let i = 0; i < ud.vines.length; i++) {
    const v = ud.vines[i];
    v.scale.set(gEase, gEase, gEase);
    v.rotation.z = Math.sin(tNow * 2.4 + i * 1.1) * 0.08;
  }
  // 飘升翠绿回春光瓣
  if (Math.random() < dt * 22) {
    const a = Math.random() * Math.PI * 2, rr = Math.random() * z.r * 0.9;
    G.fx.add({
      x: z.x + Math.cos(a) * rr, y: z.y + 0.15, z: z.z + Math.sin(a) * rr,
      vx: (Math.random() - 0.5) * 0.35, vy: 1.2 + Math.random() * 0.8, vz: (Math.random() - 0.5) * 0.35,
      life: 1.1, size: 0.09, color: 0x8cffb8, color2: 0xfff6b8, glow: 1, sway: 1.4, shrink: true
    });
  }
}

/* ============================================================================
 * 五、体道 3 门 + 天机奇门 1 门功法特效
 * ============================================================================ */

/** 15. 金刚不坏功：Blender 十二棱古篆护体鎏金金钟罩 3D Mesh（跟随主角、呼吸脉动） */
export function fxBodyGoldenBell(G, dur, lv) {
  const grp = new THREE.Group();
  const bell = makeBlenderFxMesh("goldenBell", { opacity: 0.58, additive: true, emissiveTint: lv >= 3 ? 0xffe87a : 0xffd258 });
  const sc = lv >= 3 ? 1.08 : 0.98;
  bell.scale.setScalar(sc);
  const baseRing = new THREE.Mesh(new THREE.RingGeometry(0.86 * sc, 1.08 * sc, 24), glowMat(0xffe478, 0.78));
  baseRing.rotation.x = -Math.PI / 2; baseRing.position.y = 0.06; baseRing.layers.set(LAYER_FX);
  grp.add(bell, baseRing);
  grp.position.set(G.P.x, G.P.y, G.P.z);
  G.fx.spawnMesh(grp, {
    life: dur, disposeGeo: false,
    update: (f, k, dt) => {
      grp.position.set(G.P.x, G.P.y, G.P.z);
      const pulse = 1 + Math.sin(f.t * 4.2) * 0.035;
      bell.scale.set(sc * pulse, sc * (1 + Math.cos(f.t * 4.2) * 0.02), sc * pulse);
      bell.rotation.y += dt * 0.85;
      baseRing.rotation.z -= dt * 1.6;
      const fade = k > 0.88 ? (1 - k) / 0.12 : (k < 0.06 ? k / 0.06 : 1);
      // 护盾若提前被打光也平滑消散
      const aliveMul = (G.P.shield || 0) > 0 || k < 0.1 ? 1 : 0.25;
      bell.material.opacity = 0.56 * fade * aliveMul;
      baseRing.material.opacity = 0.76 * fade * aliveMul;
    }
  });
  G.fx.schedule(dur + 0.05, () => { baseRing.geometry.dispose(); });
}

/** 16. 崩山裂地拳：跃起双拳燃金焰 + 砸地瞬间环形崩裂岩块与金色冲击气浪 */
export function fxBodySlamImpact(G, x, y, z, r, lv) {
  G.fx.bossLeapSlam(x, y, z, r, "gold");
  G.fx.rockBurst(x, y, z, lv >= 3 ? 16 : 12, { color: 0x7a654a, hot: lv >= 3, radius: 0.65, power: 6.8, life: 0.82 });
  // 立体金色冲击气浪锥环
  const cMat = createFlowScrollMat({ palette: "gold", scroll: [1.8, -3.5], scale: [3.2, 1.8], fps: 14, pixelGrid: 28, edgeFadeU: 0, edgeFadeV: 0.2, boost: 1.25 });
  const cone = new THREE.Mesh(getConeShockGeo({ rBottom: 0.6, rTop: r * 1.15, height: 1.6 }), cMat);
  cone.position.set(x, y + 0.06, z); cone.userData.sharedGeo = true; cone.layers.set(LAYER_FX);
  G.fx.spawnMesh(cone, {
    life: 0.42, sharedGeo: true,
    update: (f, k) => {
      if (cMat.uniforms) { cMat.uniforms.uTime.value = f.t; cMat.uniforms.uProgress.value = k; }
      const sc = 0.4 + k * 0.95;
      cone.scale.set(sc, 0.85 - k * 0.35, sc);
      cone.rotation.y = k * 2.5;
    }
  });
  G.fx.flashLight(x, y + 1.5, z, 0xffd858, 7.8, 12, 0.45);
}

/** 17. 血气狂狮吼：Blender 半透明赤金咆哮雄狮兽首 3D 虚影 + 三道立体音波扩散环 */
export function fxBodyLionRoar(G, x, y, z, yaw, r, lv) {
  const dx = Math.sin(yaw), dz = Math.cos(yaw);
  const lion = makeBlenderFxMesh("lionHead", { opacity: 0.88, additive: false, emissiveTint: 0xffffff });
  lion.position.set(x + dx * 0.65, y + 1.55, z + dz * 0.65);
  lion.rotation.y = yaw;
  const maxSc = lv >= 3 ? 1.52 : 1.26;
  G.fx.spawnMesh(lion, {
    life: 0.82, sharedGeo: true,
    update: (f, k) => {
      const roar = k < 0.2 ? k / 0.2 : 1;
      const shake = (1 - k) * Math.sin(f.t * 48) * 0.06;
      const sc = (0.38 + roar * 0.72 + k * 0.32) * maxSc;
      lion.scale.setScalar(sc);
      lion.position.set(x + dx * (0.65 + k * 1.25) + shake, y + 1.55 + k * 0.28, z + dz * (0.65 + k * 1.25));
      lion.material.opacity = 0.88 * (1 - Math.max(0, (k - 0.42) / 0.58));
    }
  });
  // 三道立体音波扩散环（竖直朝前 + 水平扩散双重震波）
  for (let i = 0; i < 3; i++) {
    G.fx.schedule(i * 0.08, () => {
      G.fx.ring(x, y + 0.6 + i * 0.25, z, r * (0.78 + i * 0.16), i === 0 ? 0xffe478 : 0xff6e28, 0.36, true);
      const tMat = glowMat(i === 1 ? 0xffe680 : 0xff5a20, 0.86);
      const wave = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.055, 6, 22), tMat);
      wave.position.set(x + dx * (0.8 + i * 0.35), y + 1.35, z + dz * (0.8 + i * 0.35));
      wave.rotation.y = yaw;
      wave.layers.set(LAYER_FX);
      G.fx.spawnMesh(wave, {
        life: 0.38, disposeGeo: true,
        update: (f, k) => {
          wave.scale.setScalar(0.8 + k * (r * 0.68));
          wave.position.x += dx * 0.12; wave.position.z += dz * 0.12;
          tMat.opacity = 0.86 * (1 - k);
        }
      });
    });
  }
  G.fx.flashLight(x + dx * 0.9, y + 1.6, z + dz * 0.9, 0xff9228, 7.4, 12, 0.45);
}

/** 18. 萤火幻身步：Blender 青碧八卦竹签萤火灯笼幻影 + 环绕萤火虫粒子 + 翠金星芒莲爆 */
export function buildFireflyDecoyGroup(x, y, z, lv) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);

  const lantern = makeBlenderFxMesh("fireflyLantern", { opacity: 0.95, additive: false, emissiveTint: 0xecfff6 });
  lantern.position.y = 0.62;
  lantern.scale.setScalar(lv >= 3 ? 1.14 : 1.0);
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.72, 16), glowMat(0x62f8b8, 0.78));
  halo.rotation.x = -Math.PI / 2; halo.position.y = 0.08; halo.layers.set(LAYER_FX);
  const aura = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 1), glowMat(0x52f2b0, 0.32));
  aura.position.y = 1.12; aura.layers.set(LAYER_FX);
  // 8 枚绕灯笼飞舞的实体萤火虫发光点
  const bugs = [];
  for (let i = 0; i < 8; i++) {
    const b = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), glowMat(i % 2 ? 0xffe87a : 0x72ffc8, 0.95));
    b.layers.set(LAYER_FX);
    grp.add(b);
    bugs.push({ m: b, a0: (i / 8) * Math.PI * 2, rad: 0.68 + (i % 3) * 0.22, spd: 2.2 + (i % 3) * 0.6, h: 0.75 + (i % 4) * 0.28 });
  }
  grp.add(lantern, halo, aura);
  grp.userData = { lantern, halo, aura, bugs };
  return grp;
}

export function updateFireflyDecoyGroup(G, z, dt, tNow) {
  const ud = z.mesh.userData;
  if (ud.lantern) {
    ud.lantern.rotation.y += dt * 1.8;
    ud.lantern.position.y = 0.62 + Math.sin(tNow * 3.6) * 0.14;
  }
  if (ud.halo) ud.halo.rotation.z -= dt * 2.4;
  if (ud.aura) { ud.aura.scale.setScalar(0.92 + Math.sin(tNow * 6) * 0.14); ud.aura.rotation.y -= dt * 1.5; }
  for (const b of ud.bugs) {
    const a = b.a0 + tNow * b.spd;
    b.m.position.set(Math.cos(a) * b.rad, b.h + Math.sin(tNow * 4.5 + b.a0) * 0.22, Math.sin(a) * b.rad);
  }
  if (Math.random() < dt * 14) {
    G.fx.add({
      x: z.x + (Math.random() - 0.5) * 1.4, y: z.y + 0.6 + Math.random() * 1.0, z: z.z + (Math.random() - 0.5) * 1.4,
      vx: (Math.random() - 0.5) * 0.6, vy: 0.7 + Math.random() * 0.5, vz: (Math.random() - 0.5) * 0.6,
      life: 0.7, size: 0.075, color: 0x72ffc8, color2: 0xffe87a, glow: 1, shrink: true
    });
  }
}

export function fxFireflyExplode(G, x, y, z, r, lv) {
  const lMat = glowMat(0x62f8b8, 0.95);
  const lotus = new THREE.Mesh(getLotusRingGeo({ petals: 8, innerR: 0.38, outerR: r * 0.85, height: 0.95 }), lMat);
  lotus.position.set(x, y + 0.08, z); lotus.userData.sharedGeo = true; lotus.layers.set(LAYER_FX);
  G.fx.spawnMesh(lotus, {
    life: 0.58, sharedGeo: true,
    update: (f, k) => {
      const sc = 0.35 + k * 0.95;
      lotus.scale.set(sc, 0.5 + Math.sin(k * Math.PI) * 1.1, sc);
      lotus.rotation.y = k * 3.2;
      lMat.opacity = 0.95 * (1 - k);
    }
  });
  G.fx.runeCircle(x, y, z, r * 1.08, 0.65, { palette: "wood", texUrl: VFX_ASSETS.thunderRune.url, rotSpeed: 2.8 });
  G.fx.ring(x, y + 0.14, z, r, 0xffe878, 0.34, true);
  G.fx.burst(x, y + 0.9, z, lv >= 3 ? 34 : 24, { color: [0x62f8b8, 0xffe878, 0xffffff], glow: 1, speed: 6.2, life: 0.58, size: 0.14, grav: 2.2, up: 1.8 });
  G.fx.flashLight(x, y + 1.4, z, 0x72ffc8, 7.2, 11, 0.42);
}

/* ============================================================================
 * 九、紫微宿命双通用神通特效（《七杀破军诀》与《斗数借星术》）
 * ============================================================================ */

/** 19. 《七杀破军诀》：血金煞气狂战气环 + 3D 立体破军战旗虚影破土矗立 + 赤金战意回流 */
export function fxZiweiQisha(G, x, y, z, r, lv) {
  const { fx } = G;
  // ① 地面血金双层煞阵与交叉斩气环
  fx.runeCircle(x, y, z, r * 1.12, 0.95, { palette: "blood", texUrl: VFX_ASSETS.thunderRune.url, rotSpeed: -2.6 });
  fx.ring(x, y + 0.14, z, r * 1.04, 0xff4c42, 0.48, true);
  fx.ring(x, y + 0.28, z, r * 0.78, 0xffd26e, 0.56, true);
  fx.bossSpinSlash(x, y + 0.68, z, r * 0.95, "blood");

  // 倾斜双层狂战血金光环
  for (let i = 0; i < 2; i++) {
    const tMat = glowMat(i === 0 ? 0xff4e42 : 0xffd270, 0.88);
    const torus = new THREE.Mesh(new THREE.TorusGeometry(r * (0.48 + i * 0.14), 0.065, 6, 26), tMat);
    torus.position.set(x, y + 0.92 + i * 0.22, z);
    torus.rotation.set(Math.PI / 2 + (i ? 0.34 : -0.34), 0, i * 0.8);
    torus.layers.set(LAYER_FX);
    fx.spawnMesh(torus, {
      life: 0.62, disposeGeo: true,
      update: (_, k) => {
        torus.scale.setScalar(0.55 + k * 1.15);
        torus.rotation.z += (i ? -0.18 : 0.18);
        tMat.opacity = 0.88 * (1 - k);
      }
    });
  }

  // ② 3D 破军战旗虚影（矗立于施法者斜后侧，猎猎飘荡后化煞芒散去）
  const yaw = G.P?.face || 0;
  const bx = x - Math.sin(yaw) * 0.72 + Math.cos(yaw) * 0.62, bz = z - Math.cos(yaw) * 0.72 - Math.sin(yaw) * 0.62;
  const flagGrp = new THREE.Group();
  flagGrp.position.set(bx, y, bz);
  flagGrp.rotation.y = yaw + 0.36;

  const poleMat = glowMat(0xffd278, 0.92);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 3.35, 6), poleMat);
  pole.position.y = 1.68;
  const spear = new THREE.Mesh(new THREE.ConeGeometry(0.125, 0.46, 4), glowMat(0xfff0b8, 0.96));
  spear.position.y = 3.54;
  const cross = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.06, 0.06), poleMat);
  cross.position.set(0.48, 3.0, 0);

  const clothMat = new THREE.MeshBasicMaterial({ color: 0xd82032, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false });
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 1.92, 4, 2), clothMat);
  cloth.position.set(0.64, 2.02, 0);
  const trimMat = glowMat(0xffd46a, 0.94);
  const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), trimMat);
  emblem.position.set(0.56, 1.92, 0.03); emblem.scale.set(0.95, 1.45, 0.22);
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.78, 16), glowMat(0xff5240, 0.78));
  auraRing.rotation.x = -Math.PI / 2; auraRing.position.y = 0.1;

  for (const m of [pole, spear, cross, cloth, emblem, auraRing]) m.layers.set(LAYER_FX);
  flagGrp.add(pole, spear, cross, cloth, emblem, auraRing);
  fx.spawnMesh(flagGrp, {
    life: 1.18, disposeGeo: true,
    update: (f, k) => {
      // 破土迅猛升起，随后随风猎动并缓缓虚化
      const rise = Math.min(1, k / 0.18);
      flagGrp.position.y = y - (1 - rise) * 1.45;
      cloth.rotation.y = Math.sin(f.t * 14) * 0.24;
      cloth.rotation.z = Math.cos(f.t * 9.5) * 0.06;
      emblem.rotation.z = f.t * 3.2;
      auraRing.rotation.z = -f.t * 2.8;
      auraRing.scale.setScalar(0.8 + Math.sin(f.t * 8) * 0.15 + k * 0.55);
      const fade = k > 0.68 ? 1 - (k - 0.68) / 0.32 : 1;
      poleMat.opacity = 0.92 * fade;
      spear.material.opacity = 0.98 * fade;
      clothMat.opacity = 0.86 * fade;
      trimMat.opacity = 0.94 * fade;
      auraRing.material.opacity = 0.78 * fade;
    }
  });

  // ③ 血金煞气冲天星屑与闪光
  fx.burst(x, y + 1.0, z, 26 + lv * 6, {
    color: [0xff3c3c, 0xffd268, 0xff8a48, 0xffffff],
    glow: 1, speed: 6.4, life: 0.68, size: 0.15, grav: 1.6, up: 2.6
  });
  fx.flashLight(x, y + 1.8, z, 0xff4c38, 8.2, 13, 0.48);
}

/** 《七杀破军诀》持续狂战期周身血金气环微粒刷新 */
export function fxZiweiQishaAura(G, P, dt, chain = 0) {
  if (!P || P.dead || Math.random() > dt * (10 + chain * 5)) return;
  const a = Math.random() * Math.PI * 2, rad = 0.52 + Math.random() * 0.42;
  G.fx.add({
    x: P.x + Math.cos(a) * rad,
    y: P.y + 0.12 + Math.random() * 0.65,
    z: P.z + Math.sin(a) * rad,
    vx: -Math.sin(a) * 0.9,
    vy: 1.15 + chain * 0.25 + Math.random() * 0.6,
    vz: Math.cos(a) * 0.9,
    life: 0.48,
    size: 0.085 + chain * 0.014,
    color: Math.random() < 0.45 ? 0xffd870 : 0xff4642,
    color2: 0x8f101c,
    glow: 1,
    shrink: true
  });
}

/** 20. 《斗数借星术》：脚下紫微十二宫星图展开 + 紫金借星天柱落芒（支持双曜并照/斗转星移双态演绎） */
export function fxZiweiJixing(G, x, y, z, r, lv, doubled) {
  const { fx, P } = G;
  // ① 地面紫微十二宫星图阵盘（外环 + 内方宫框 + 12 宫发光星位顶点依次旋转展开）
  const chartGrp = new THREE.Group();
  chartGrp.position.set(x, y + 0.09, z);
  const outerMat = glowMat(0xb682ff, 0.74);
  const outerRing = new THREE.Mesh(new THREE.RingGeometry(r * 0.88, r * 0.97, 24), outerMat);
  outerRing.rotation.x = -Math.PI / 2;
  const innerMat = glowMat(0xf5cf72, 0.76);
  const innerRing = new THREE.Mesh(new THREE.RingGeometry(r * 0.48, r * 0.54, 12), innerMat);
  innerRing.rotation.x = -Math.PI / 2;
  // 十二宫星位节点与对宫星轨金线
  const starMat = glowMat(0xfff4c2, 0.96);
  const palaceNodes = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const node = new THREE.Mesh(new THREE.OctahedronGeometry(i % 3 === 0 ? 0.14 : 0.095, 0), starMat);
    node.position.set(Math.cos(a) * r * 0.72, 0.08, Math.sin(a) * r * 0.72);
    node.layers.set(LAYER_FX);
    chartGrp.add(node);
    palaceNodes.push(node);
  }
  const diagMat = glowMat(0x96d4ff, 0.72);
  for (let i = 0; i < 6; i++) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(r * 1.44, 0.055), diagMat);
    line.rotation.set(-Math.PI / 2, 0, (i / 6) * Math.PI);
    line.position.y = 0.02;
    line.layers.set(LAYER_FX);
    chartGrp.add(line);
  }
  for (const m of [outerRing, innerRing]) m.layers.set(LAYER_FX);
  chartGrp.add(outerRing, innerRing);

  fx.spawnMesh(chartGrp, {
    life: 1.25, disposeGeo: true,
    update: (f, k) => {
      const open = Math.min(1, k / 0.16);
      chartGrp.scale.setScalar(0.25 + open * 0.75);
      chartGrp.rotation.y = f.t * (doubled ? 1.45 : -2.1);
      const fade = k > 0.72 ? 1 - (k - 0.72) / 0.28 : 1;
      outerMat.opacity = 0.92 * fade;
      innerMat.opacity = 0.88 * fade;
      starMat.opacity = 0.96 * fade;
      diagMat.opacity = 0.72 * fade;
      palaceNodes.forEach((n, idx) => { n.position.y = 0.08 + Math.sin(f.t * 8 + idx * 0.6) * 0.1; });
    }
  });

  // ② 紫金借星落芒天柱（双曜并照降下紫金+苍金双星天柱；斗转星移降下星蓝单柱并向主角回流减 CD 星芒）
  const beams = doubled
    ? [[0, 0, 0xc792ff, 0xffe486, 1.05], [0.95, -0.65, 0x8ad8ff, 0xfff4c2, 0.74]]
    : [[0, 0, 0xb896ff, 0x86e0ff, 0.88]];
  for (const [ox, oz, colOuter, colCore, sc] of beams) {
    const bGrp = new THREE.Group();
    bGrp.position.set(x + ox, y, z + oz);
    const outM = glowMat(colOuter, 0.52);
    const inM = glowMat(colCore, 0.76);
    const colOut = new THREE.Mesh(new THREE.CylinderGeometry(0.42 * sc, 0.82 * sc, 10.5, 12, 1, true), outM);
    colOut.position.y = 5.25;
    const colIn = new THREE.Mesh(new THREE.CylinderGeometry(0.15 * sc, 0.28 * sc, 10.8, 10, 1, true), inM);
    colIn.position.y = 5.4;
    const starHead = new THREE.Mesh(new THREE.OctahedronGeometry(0.52 * sc, 1), glowMat(0xfff6d2, 0.92));
    starHead.position.y = 7.6;
    for (const m of [colOut, colIn, starHead]) m.layers.set(LAYER_FX);
    bGrp.add(colOut, colIn, starHead);
    fx.spawnMesh(bGrp, {
      life: 0.78, disposeGeo: true,
      update: (f, k) => {
        const drop = Math.min(1, k / 0.22);
        starHead.position.y = 7.6 * (1 - drop) + 0.65;
        starHead.rotation.y = f.t * 9;
        starHead.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.65);
        const w = (1 - k * 0.45) * (0.4 + drop * 0.6);
        colOut.scale.set(w, 1, w);
        colIn.scale.set(w * 0.9, 1, w * 0.9);
        const fade = k > 0.42 ? 1 - (k - 0.42) / 0.58 : 1;
        outM.opacity = 0.52 * fade;
        inM.opacity = 0.76 * fade;
        starHead.material.opacity = 0.92 * fade;
      }
    });
  }

  fx.runeCircle(x, y + 0.04, z, r * (doubled ? 1.16 : 0.96), 0.85, { palette: "thunder", texUrl: VFX_ASSETS.thunderRune.url, rotSpeed: doubled ? 3.2 : -3.2 });
  fx.ring(x, y + 0.16, z, r * (doubled ? 1.15 : 0.95), doubled ? 0xffe284 : 0xc79aff, 0.55, true);
  fx.burst(x, y + 0.95, z, doubled ? 38 + lv * 6 : 24 + lv * 5, {
    color: doubled ? [0xffe484, 0xc896ff, 0x8ce2ff, 0xffffff] : [0xc896ff, 0x86e0ff, 0xffe8a0],
    glow: 1, speed: doubled ? 7.2 : 5.4, life: 0.72, size: 0.14, grav: 1.2, up: 2.8
  });

  // 斗转星移（缩减 CD）时，星光逆流回旋向主角汇聚
  if (!doubled && P) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const sx = x + Math.cos(a) * r * 0.8, sz = z + Math.sin(a) * r * 0.8;
      fx.add({
        x: sx, y: y + 0.45 + (i % 3) * 0.25, z: sz,
        vx: (P.x - sx) * 2.1, vy: 1.2, vz: (P.z - sz) * 2.1,
        life: 0.52, size: 0.11, color: 0x86e4ff, color2: 0xffe896, glow: 1, shrink: true
      });
    }
  }
  fx.flashLight(x, y + 2.2, z, doubled ? 0xffe084 : 0xc898ff, doubled ? 9.5 : 7.6, 15, 0.52);
}
