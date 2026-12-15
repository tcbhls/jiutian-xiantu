// 特效系统：方块粒子池 + 程序化 3D 特效建模 + 2.5D 像素化 Shader + Google Flow 6 套云端资产 + HD-2D 瞬时点光源池 + 渡劫天象调度器
import { THREE, LAYER_FX, glowMat, disposeTree } from "./gfx.js";
import {
  getSlashArcGeo, getPillarGeo, getVortexGeo, getDomeGeo,
  getConeShockGeo, getRuneDiscGeo, getQuadGeo, getSwordBladeGeo,
  createLightningBoltGeo, getTribulationCloudGeo, getOrbGeo,
  getSpiralConeGeo, getCrescentWaveGeo, getBaguaFrameGeo,
  getRockChunkGeo
} from "./vfx-meshes.js";
import {
  createFlowScrollMat, createRuneCircleMat, createFlipbookMat,
  createShieldDomeMat, createLightningMat, createRibbonTrailMat, loadPixelTex
} from "./vfx-shaders.js";

const MAXP = 700;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color(), _c2 = new THREE.Color(), _e = new THREE.Euler();

/** 全部 Google Flow 云端生成并经 tools/flow-to-spritesheet.py 转换的像素资产清单 */
export const VFX_ASSETS = {
  thunderRune:   { url: "./vfx/rune_thunder.png" },
  abyssRune:     { url: "./vfx/rune_abyss.png" },
  oceanRune:     { url: "./vfx/rune_ocean.png" },
  slashMask:     { url: "./vfx/slash_mask.png" },
  thunderBurst:  { url: "./vfx/thunder_burst.png", cols: 4, rows: 4, frames: 16 },
  abyssEruption: { url: "./vfx/abyss_eruption.png", cols: 4, rows: 4, frames: 16 },
  alchemyBoom:   { url: "./vfx/alchemy_boom.png", cols: 4, rows: 4, frames: 16 },
  tideBurst:     { url: "./vfx/tide_burst.png", cols: 4, rows: 4, frames: 16 }
};

/** 十六进制颜色自动推断最贴合的修仙色板，兼容旧调用方只传 color 数值 */
function guessPalette(color) {
  if (typeof color === "string") return color;
  _c.set(color ?? 0xbfe9ff);
  const hsl = { h: 0, s: 0, l: 0 };
  _c.getHSL(hsl);
  if (hsl.s < 0.12) return "sword";
  const h = hsl.h * 360;
  if (h >= 245 && h < 315) return hsl.l < 0.42 ? "abyss" : "thunder";
  if (h >= 315 || h < 28) return "fire";
  if (h >= 28 && h < 68) return "gold";
  if (h >= 68 && h < 165) return "wood";
  if (h >= 165 && h < 215) return "sword";
  return "ice";
}

export class Fx {
  constructor(scene, groundH) {
    this.scene = scene; this.groundH = groundH;
    // 1. 两个实例化像素方块粒子池：实体方块（受环境光）与发光方块（加色混合）
    const geo = new THREE.BoxGeometry(1, 1, 1);
    this.solid = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), MAXP);
    this.glow = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), MAXP);
    for (const m of [this.solid, this.glow]) {
      m.layers.set(LAYER_FX); m.frustumCulled = false; m.count = 0;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.setColorAt(0, _c.set(0xffffff));
      scene.add(m);
    }
    this.P = [];             // 方块粒子
    this.trails = [];        // 武器刀光条带
    this.ribbons = [];       // 御剑飞行流光长虹宽带
    this.rings = [];         // 基础环 / 预警圈
    this.objs = [];          // 飞行物（飞剑 / 火球 / 箭矢）
    this.meshFx = [];        // 程序化 3D 建模 & Shader & Flipbook 特效实例
    this.timers = [];        // 确定性帧步进延时事件队列（用于渡劫三幕连环天象）
    this.clock = 0;

    // 渡劫/天象全局天色调制器（与 daytime.js 无侵入叠乘：压暗乌云、雷电闪白、成仙金辉）
    this.skyMod = { r: 1, g: 1, b: 1, flash: 0, darkT: 0, darkDur: 0, goldT: 0 };

    // 2. 预分配 3 盏 HD-2D 动态点光源池（常驻场景零增删，杜绝移动端 WebGL Shader 重编译卡顿）
    this.lights = [];
    for (let i = 0; i < 3; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 10, 1.6);
      l.position.set(0, -100, 0);
      scene.add(l);
      this.lights.push({ light: l, t: 0, life: 0, maxI: 0 });
    }

    // 预热全部 8 套 Google Flow 云端像素资产（文件缺失时静默回退程序化 Shader）
    loadPixelTex(VFX_ASSETS.thunderRune.url);
    loadPixelTex(VFX_ASSETS.abyssRune.url);
    loadPixelTex(VFX_ASSETS.oceanRune.url);
    loadPixelTex(VFX_ASSETS.slashMask.url, { repeat: true });
    loadPixelTex(VFX_ASSETS.thunderBurst.url);
    loadPixelTex(VFX_ASSETS.abyssEruption.url);
    loadPixelTex(VFX_ASSETS.alchemyBoom.url);
    loadPixelTex(VFX_ASSETS.tideBurst.url);
  }

  /** 确定性帧调度定时器：兼容正常播放与 window.__jt.sim() 自动化截屏 */
  schedule(delay, fn) {
    this.timers.push({ t: delay, fn });
  }

  /** 将渡劫天象天色叠加到全屏后处理 tint（供 main.js 每帧 applySky 之后调用） */
  applySkyMod(tintVec) {
    const sm = this.skyMod;
    if (sm.darkT > 0) {
      const k = Math.min(1, sm.darkT / 0.45);
      tintVec.x *= THREE.MathUtils.lerp(1, 0.56, k);
      tintVec.y *= THREE.MathUtils.lerp(1, 0.48, k);
      tintVec.z *= THREE.MathUtils.lerp(1, 0.74, k);
    }
    if (sm.goldT > 0) {
      const k = Math.min(1, sm.goldT / 0.5);
      tintVec.x *= THREE.MathUtils.lerp(1, 1.18, k);
      tintVec.y *= THREE.MathUtils.lerp(1, 1.10, k);
      tintVec.z *= THREE.MathUtils.lerp(1, 0.90, k);
    }
    if (sm.flash > 0.005) {
      tintVec.x += sm.flash * 0.45;
      tintVec.y += sm.flash * 0.40;
      tintVec.z += sm.flash * 0.55;
    }
  }

  /* ---------- HD-2D 动态闪光点光源（照亮 3D 地形与像素角色） ---------- */
  flashLight(x, y, z, color = 0xc8b4ff, intensity = 5.5, distance = 9.5, life = 0.28) {
    let slot = this.lights.find((s) => s.life <= 0);
    if (!slot) slot = this.lights.reduce((a, b) => (a.life - a.t < b.life - b.t ? a : b));
    slot.light.color.set(color);
    slot.light.distance = distance;
    slot.light.position.set(x, y, z);
    slot.light.intensity = intensity;
    slot.t = 0;
    slot.life = life;
    slot.maxI = intensity;
  }

  /** 注册一个带生命周期的 Shader/Mesh 特效 */
  spawnMesh(mesh, { life = 0.4, billboard = false, disposeGeo = false, sharedGeo = false, update = null } = {}) {
    mesh.layers.set(LAYER_FX);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    const fx = { m: mesh, t: 0, life, billboard, disposeGeo, sharedGeo, update };
    this.meshFx.push(fx);
    return fx;
  }

  /* ---------- 基础方块粒子 ---------- */
  add(o) {
    if (this.P.length >= MAXP * 2 - 4) return;
    o.t = 0; o.life = o.life || 0.5; o.size = o.size || 0.1; o.grav = o.grav == null ? 0 : o.grav; o.drag = o.drag || 0;
    o.rot = Math.random() * 6.28; o.spin = o.spin == null ? (Math.random() - 0.5) * 8 : o.spin;
    this.P.push(o);
  }
  burst(x, y, z, n, opt) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, sp = (opt.speed || 3) * (0.4 + Math.random() * 0.6), up = opt.up == null ? 0.6 : opt.up;
      this.add({
        x: x + (Math.random() - 0.5) * (opt.spread || 0.1), y: y + (Math.random() - 0.5) * (opt.spread || 0.1), z: z + (Math.random() - 0.5) * (opt.spread || 0.1),
        vx: Math.cos(a) * sp, vy: (Math.random() * 0.8 + 0.2) * sp * up + (opt.vy || 0), vz: Math.sin(a) * sp,
        life: (opt.life || 0.4) * (0.6 + Math.random() * 0.6), size: (opt.size || 0.1) * (0.6 + Math.random() * 0.7),
        color: Array.isArray(opt.color) ? opt.color[(Math.random() * opt.color.length) | 0] : opt.color,
        glow: opt.glow, grav: opt.grav == null ? 9 : opt.grav, drag: opt.drag || 1.5, shrink: opt.shrink !== false, floor: opt.floor
      });
    }
  }
  hit(x, y, z, crit) {
    // 元气骑士风命中星爆：灼白核心碎片 + 高饱和荧光彩边星花 + 双环冲击波
    const cols = crit ? [0xffffff, 0xfff59d, 0xffae38, 0x7ef8ff] : [0xffffff, 0xfff2a8, 0x8ef2ff];
    this.burst(x, y, z, crit ? 22 : 12, { color: cols, glow: 1, speed: crit ? 7.2 : 4.8, life: crit ? 0.28 : 0.22, size: crit ? 0.16 : 0.12, grav: 0, drag: 4.8, up: 0.48 });
    this.ring(x, y, z, crit ? 1.45 : 0.92, crit ? 0xffe47a : 0xfff4c2, 0.15, true);
    if (crit) {
      this.ring(x, y + 0.05, z, 0.95, 0xffffff, 0.12, true);
      this.flashLight(x, y + 0.5, z, 0xffe49c, 4.4, 6.8, 0.18);
    }
    // 十字星爆像素闪芒（亮白内芯 + 荧光彩边，120ms 瞬闪）
    const grp = new THREE.Group();
    grp.position.set(x, y + 0.08, z);
    const armL = crit ? 1.05 : 0.66, armW = crit ? 0.14 : 0.095;
    const starCol = crit ? 0xffd24c : 0x76f2ff;
    const outerM = glowMat(starCol, 0.92);
    const innerM = glowMat(0xffffff, 0.98);
    for (let i = 0; i < 2; i++) {
      const a = i * Math.PI * 0.5 + (crit ? 0.32 : 0.15);
      const po = new THREE.Mesh(new THREE.PlaneGeometry(armL, armW), outerM);
      const pi = new THREE.Mesh(new THREE.PlaneGeometry(armL * 0.86, armW * 0.45), innerM);
      po.rotation.z = pi.rotation.z = a;
      po.layers.set(LAYER_FX); pi.layers.set(LAYER_FX);
      grp.add(po, pi);
    }
    this.spawnMesh(grp, {
      life: crit ? 0.16 : 0.12,
      billboard: true,
      disposeGeo: true,
      update: (f, k) => {
        const s = 0.55 + Math.sin(k * Math.PI) * 0.82;
        grp.scale.setScalar(s);
        outerM.opacity = 0.92 * (1 - k);
        innerM.opacity = 0.98 * (1 - k * k);
      }
    });
  }
  blood(x, y, z, color = 0xa82a22) { this.burst(x, y, z, 7, { color: [color, 0x7d1c18], speed: 2.6, life: 0.5, size: 0.09, grav: 12, floor: 1 }); }
  dust(x, y, z, n = 5) { this.burst(x, y, z, n, { color: [0xd8cdb4, 0xc9bda2, 0xe9e0cc], speed: 1.3, life: 0.5, size: 0.14, grav: -1, drag: 3, up: 0.35 }); }
  leaves(x, y, z) { this.burst(x, y, z, 10, { color: [0x6fca78, 0x9ff2c8, 0x4f9a55], speed: 2.2, life: 0.7, size: 0.1, grav: 4, drag: 2 }); }
  sparkle(x, y, z, color = 0x9ff2ff, n = 14) { this.burst(x, y, z, n, { color: [color, 0xffffff], glow: 1, speed: 2.4, life: 0.8, size: 0.09, grav: -3, drag: 2.5, up: 1.2, spread: 0.5 }); }

  /* ============================================================================
   * 1. 御剑拖尾与国风泼墨剑气（使用 Google Flow slash_mask.png）
   * ============================================================================ */

  /** 弯月剑气斩击弧面（默认挂载 Google Flow 国风水墨锐锋遮罩 slash_mask.png，一键七系换色） */
  slashArc(x, y, z, face, {
    palette = "sword",
    radius = 1.9,
    arc = Math.PI * 0.88,
    tilt = 0.18,
    dir = 1,
    life = 0.24,
    yOff = 0.95,
    useMask = true
  } = {}) {
    const geo = getSlashArcGeo({ innerR: radius * 0.38, outerR: radius, arc, lift: 0.16 * dir });
    const mat = createFlowScrollMat({
      palette,
      scroll: [-3.2 * dir, 0.0],
      scale: [2.8, 2.0],
      fps: 14,
      pixelGrid: 32,
      edgeFadeU: 0.10,
      edgeFadeV: 0.08,
      boost: 1.32,
      maskUrl: useMask ? VFX_ASSETS.slashMask.url : null,
      flipMaskV: true // 让 slash_mask 上方的灼白主刃锋朝向弯月外弧 v=1！
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y + yOff, z);
    m.rotation.order = "YXZ";
    m.rotation.y = face - dir * 0.42;
    m.rotation.z = tilt * dir;
    // 同步沿荧光月牙外弧撒出 6 颗高饱和像素刃芒星屑
    const sparkCols = palette === "fire" || palette === "blood" ? [0xffffff, 0xffc648, 0xff4658]
      : palette === "gold" ? [0xffffff, 0xffe872, 0xffa82c]
      : palette === "abyss" || palette === "thunder" ? [0xffffff, 0xd49eff, 0x8a42ff]
      : [0xffffff, 0x9ef8ff, 0x38d2ff];
    for (let i = 0; i < 6; i++) {
      const a = face + (i / 5 - 0.5) * arc * 0.85;
      const r0 = radius * (0.76 + Math.random() * 0.24);
      this.add({
        x: x + Math.sin(a) * r0, y: y + yOff + (Math.random() - 0.5) * 0.22, z: z + Math.cos(a) * r0,
        vx: Math.sin(a) * 2.2, vy: 0.4 + Math.random() * 0.6, vz: Math.cos(a) * 2.2,
        life: 0.18 + Math.random() * 0.08, size: 0.095, color: sparkCols[i % sparkCols.length], glow: 1, drag: 4, shrink: true
      });
    }
    this.spawnMesh(m, {
      life,
      update: (fx, k) => {
        m.rotation.y = face + dir * (-0.42 + k * 0.92);
        const s = 0.86 + Math.sin(k * Math.PI * 0.7) * 0.24;
        m.scale.set(s, 1, s);
      }
    });
  }

  /** 创建御剑流光长虹宽幅拖尾条带（由 main.js 挂在主角御剑下方，飞行时拉出国风水墨青莲长虹） */
  createRibbonTrail({ palette = "sword", width = 0.72, len = 18 } = {}) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(len * 6), 3));
    const uvs = new Float32Array(len * 4);
    for (let i = 0; i < len; i++) {
      const u = i / (len - 1);
      uvs[i * 4]     = u; uvs[i * 4 + 1] = 0;
      uvs[i * 4 + 2] = u; uvs[i * 4 + 3] = 1;
    }
    geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    const idx = [];
    for (let i = 0; i < len - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
    geo.setIndex(idx);
    const mat = createRibbonTrailMat({ palette, maskUrl: VFX_ASSETS.slashMask.url, speed: 2.2, fps: 14, boost: 1.12 });
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    m.layers.set(LAYER_FX);
    m.visible = false;
    this.scene.add(m);
    const rb = { m, mat, n: len, width, pts: [], active: false, sampleT: 0 };
    this.ribbons.push(rb);
    return rb;
  }

  /** 推进一帧御剑流光拖尾位置（在 main.js 御剑移动时喂入坐标与朝向） */
  pushRibbon(rb, x, y, z, face, active, dt) {
    if (!rb) return;
    rb.active = active;
    rb.sampleT += dt;
    if (active) {
      // 每 ~22ms 采一个航点，保证静止或匀速都有飘逸的长虹长度
      if (rb.pts.length === 0 || rb.sampleT >= 0.022) {
        rb.sampleT = 0;
        const rx = Math.cos(face) * rb.width * 0.5;
        const rz = -Math.sin(face) * rb.width * 0.5;
        rb.pts.unshift([x - rx, y, z - rz, x + rx, y, z + rz]);
        if (rb.pts.length > rb.n) rb.pts.pop();
      } else if (rb.pts.length > 0) {
        const rx = Math.cos(face) * rb.width * 0.5;
        const rz = -Math.sin(face) * rb.width * 0.5;
        rb.pts[0] = [x - rx, y, z - rz, x + rx, y, z + rz];
      }
    } else if (rb.pts.length > 0 && rb.sampleT >= 0.02) {
      rb.sampleT = 0;
      rb.pts.pop();
    }
  }

  /** 御剑起飞特效：脚下青莲法阵展开 + 破风冲击锥 + 青光点光源 */
  flyTakeoff(x, y, z, face) {
    this.runeCircle(x, y, z, 2.0, 0.55, { palette: "sword", texUrl: VFX_ASSETS.thunderRune.url, rotSpeed: -2.6 });
    this.castSword(x, y - 0.5, z, face, "sword");
    this.burst(x, y + 0.2, z, 16, { color: [0xffffff, 0x8be8ff, 0x2f8cff], glow: 1, speed: 3.6, life: 0.45, size: 0.1, grav: -2.2, drag: 2.5, up: 1.0, spread: 0.5 });
    this.flashLight(x, y + 0.8, z, 0x7fd8ff, 4.5, 8, 0.32);
  }

  /* ============================================================================
   * 2. 基础法阵、序列帧、护盾、主角三大剑诀与雷法
   * ============================================================================ */

  /** 贴地八卦/黑潮魔阵（支持 Google Flow 贴图，未就绪时回退程序化阵纹） */
  runeCircle(x, y, z, r = 2.4, life = 0.55, {
    palette = "thunder",
    texUrl = null,
    rotSpeed = 1.8,
    follow = null
  } = {}) {
    const mat = createRuneCircleMat({ palette, texUrl, rotSpeed, fps: 12, pixelGrid: 64, boost: 1.08 });
    const m = new THREE.Mesh(getRuneDiscGeo(1.0), mat);
    m.position.set(x, y + 0.08, z);
    m.scale.setScalar(r);
    return this.spawnMesh(m, {
      life,
      update: (fx, k) => {
        if (follow) {
          const fp = follow();
          if (fp) m.position.set(fp.x, this.groundH(fp.x, fp.z) + 0.08, fp.z);
        }
        const pop = k < 0.18 ? 0.55 + (k / 0.18) * 0.45 : 1.0;
        m.scale.setScalar(r * pop);
      }
    });
  }

  /** Google Flow / Veo 像素序列帧 Flipbook 播放器（面向正交相机） */
  flipbook(x, y, z, {
    texUrl,
    cols = 4,
    rows = 4,
    frames = 16,
    size = 3.2,
    life = 0.72,
    palette = "thunder",
    preserveColor = true,
    bottomPivot = false,
    boost = 1.06,
    additive = false
  } = {}) {
    if (!texUrl) return null;
    const mat = createFlipbookMat({ texUrl, cols, rows, frames, palette, preserveColor, boost, additive });
    const m = new THREE.Mesh(getQuadGeo(size, bottomPivot), mat);
    m.position.set(x, y, z);
    return this.spawnMesh(m, { life, billboard: true });
  }

  /** 灵力护盾 / 冲击穹顶 */
  shieldDome(x, y, z, r = 1.6, life = 0.42, { palette = "wood", expand = 0.35, follow = null } = {}) {
    const mat = createShieldDomeMat({ palette, fps: 12, boost: 1.1 });
    const m = new THREE.Mesh(getDomeGeo({ radius: 1.0 }), mat);
    m.position.set(x, y + 0.04, z);
    m.scale.setScalar(r);
    return this.spawnMesh(m, {
      life,
      update: (fx, k) => {
        if (follow) {
          const fp = follow();
          if (fp) m.position.set(fp.x, fp.y + 0.04, fp.z);
        }
        const s = follow ? r * (0.85 + Math.sin(k * Math.PI) * 0.18) : r * (0.45 + Math.pow(k, 0.55) * (0.55 + expand));
        m.scale.set(s, follow ? s * 1.15 : s * (1.0 - k * 0.25), s);
      }
    });
  }

  /** 御剑术破风刺芒 */
  castSword(x, y, z, face, palette = "sword") {
    const mat = createFlowScrollMat({
      palette, scroll: [0, -5.0], scale: [3.0, 2.0], fps: 14, pixelGrid: 24, edgeFadeU: 0.0, edgeFadeV: 0.18, boost: 1.2
    });
    const m = new THREE.Mesh(getConeShockGeo({ radius: 0.52, length: 1.9 }), mat);
    m.position.set(x, y + 1.0, z);
    m.rotation.y = face;
    this.spawnMesh(m, {
      life: 0.24,
      update: (fx, k) => {
        const s = 0.65 + k * 0.75;
        m.scale.set(s, s, 0.8 + k * 0.6);
      }
    });
    this.flashLight(x, y + 1.1, z, 0x8ad8ff, 3.6, 6.5, 0.18);
  }

  /** 万剑归宗蓄势剑阵 */
  swordArray(x, y, z, r = 3.6) {
    this.runeCircle(x, y, z, r, 0.72, { palette: "sword", texUrl: VFX_ASSETS.thunderRune.url, rotSpeed: -2.2 });
    const vMat = createFlowScrollMat({
      palette: "sword", scroll: [1.8, -3.2], scale: [3.4, 2.4], fps: 12, pixelGrid: 32, edgeFadeU: 0, edgeFadeV: 0.22, boost: 1.05
    });
    const vm = new THREE.Mesh(getVortexGeo({ rBottom: 0.55, rTop: r * 0.72, height: 3.1 }), vMat);
    vm.position.set(x, y + 0.05, z);
    this.spawnMesh(vm, {
      life: 0.62,
      update: (fx, k) => {
        vm.rotation.y = k * 4.5;
        const s = 0.7 + k * 0.45;
        vm.scale.set(s, 0.85 + k * 0.3, s);
      }
    });
    this.flashLight(x, y + 1.6, z, 0x8fdfff, 5.2, 10, 0.45);
  }

  /** 《五雷咒》蓄势阶段 */
  thunderRune(x, y, z, r = 2.4, life = 0.35, follow = null) {
    this.runeCircle(x, y, z, r, life + 0.12, { palette: "thunder", texUrl: VFX_ASSETS.thunderRune.url, rotSpeed: 2.6, follow });
    const vMat = createFlowScrollMat({
      palette: "thunder", scroll: [-2.4, 3.8], scale: [3.6, 2.6], fps: 12, pixelGrid: 30, edgeFadeU: 0, edgeFadeV: 0.24, boost: 1.1
    });
    const vm = new THREE.Mesh(getVortexGeo({ rBottom: 0.32, rTop: r * 0.72, height: 4.8, twist: -Math.PI * 1.6 }), vMat);
    vm.position.set(x, y + 0.08, z);
    this.spawnMesh(vm, {
      life: life + 0.06,
      update: (fx, k) => {
        if (follow) { const fp = follow(); if (fp) vm.position.set(fp.x, this.groundH(fp.x, fp.z) + 0.08, fp.z); }
        vm.rotation.y = -k * 5.2;
        const s = 1.0 - k * 0.45;
        vm.scale.set(s, 1.0, s);
      }
    });
    this.flashLight(x, y + 1.2, z, 0xa882ff, 2.8, 7, life);
  }

  /** 《五雷咒》爆发落雷（支持指定 palette：默认紫霄 thunder，渡劫终雷可传 gold） */
  thunderStrike(x, y, z, r = 2.4, { palette = "thunder", scale = 1.0 } = {}) {
    for (let i = 0; i < 2; i++) {
      const bGeo = createLightningBoltGeo({
        height: 9.8 * scale,
        segments: 11,
        jitter: (i === 0 ? 0.92 : 1.15) * scale,
        widthTop: (i === 0 ? 0.54 : 0.30) * scale,
        widthBottom: (i === 0 ? 0.28 : 0.16) * scale,
        branches: i === 0 ? 5 : 3
      });
      const bMat = createLightningMat({ palette, fps: 18, boost: i === 0 ? 1.18 : 1.05 });
      const bm = new THREE.Mesh(bGeo, bMat);
      bm.position.set(x + (i ? (Math.random() - 0.5) * 0.45 : 0), y + 0.02, z + (i ? (Math.random() - 0.5) * 0.45 : 0));
      this.spawnMesh(bm, { life: i === 0 ? 0.44 : 0.34, disposeGeo: true });
    }
    const pMat = createFlowScrollMat({
      palette, scroll: [0.8, -5.2], scale: [4.6, 3.2], fps: 14, pixelGrid: 32, edgeFadeU: 0, edgeFadeV: 0.22, boost: 1.0
    });
    const pm = new THREE.Mesh(getPillarGeo({ rBottom: 0.46 * scale, rTop: 0.28 * scale, height: 8.6 * scale, bulge: 0.12 }), pMat);
    pm.position.set(x, y + 0.02, z);
    this.spawnMesh(pm, {
      life: 0.32,
      update: (fx, k) => { const sc = 0.72 + k * 0.65; pm.scale.set(sc, 1.0, sc); pm.rotation.y = k * 3.4; }
    });
    const isGold = palette === "gold";
    this.ring(x, y + 0.08, z, r * 1.18, isGold ? 0xffe082 : 0xb8a8ff, 0.34, true);
    this.ring(x, y + 0.11, z, r * 0.72, 0xffffff, 0.22, true);
    this.flipbook(x, y + r * 0.90 * scale, z, {
      texUrl: VFX_ASSETS.thunderBurst.url,
      cols: VFX_ASSETS.thunderBurst.cols,
      rows: VFX_ASSETS.thunderBurst.rows,
      frames: VFX_ASSETS.thunderBurst.frames,
      size: r * 2.45 * scale,
      life: 0.86,
      palette,
      preserveColor: !isGold,
      bottomPivot: false,
      boost: 1.08,
      additive: false
    });
    this.flashLight(x, y + 1.8, z, isGold ? 0xffe48a : 0xcab8ff, 8.5, 13, 0.36);
    this.burst(x, y + 0.35, z, 24, {
      color: isGold ? [0xffffff, 0xffe484, 0xe8a428] : [0xffffff, 0xe2d4ff, 0x9b72ff, 0x6236d8],
      glow: 1, speed: 6.4, life: 0.42, size: 0.13, grav: 7, drag: 2.2, up: 1.15, spread: 0.45
    });
    this.dust(x, y + 0.08, z, 10);
  }

  /* ============================================================================
   * 3. Boss 妖王黑潮大招（使用 Google Flow rune_abyss.png + abyss_eruption.png）
   * ============================================================================ */

  /** 黑潮落点预警：贴地旋转邪眼棘刺黑潮魔阵 */
  abyssTelegraph(x, y, z, r = 1.8, life = 1.0) {
    this.runeCircle(x, y, z, r, life + 0.08, {
      palette: "abyss",
      texUrl: VFX_ASSETS.abyssRune.url,
      rotSpeed: -2.1
    });
    this.flashLight(x, y + 0.6, z, 0xc82270, 2.2, 5.5, life * 0.8);
  }

  /** 黑潮大招爆发：Google Flow Veo 16 帧猩红+暗紫黑潮魔爆 + 魔气旋涡 + 暗紫血光点光源 */
  abyssEruption(x, y, z, r = 2.0) {
    // 1. Flow Veo 16 帧猩红血环 + 暗紫龙卷魔柱（抬至 r*1.04 避开地板深度裁切底缘）
    this.flipbook(x, y + r * 1.04, z, {
      texUrl: VFX_ASSETS.abyssEruption.url,
      cols: VFX_ASSETS.abyssEruption.cols,
      rows: VFX_ASSETS.abyssEruption.rows,
      frames: VFX_ASSETS.abyssEruption.frames,
      size: r * 2.75,
      life: 0.92,
      palette: "abyss",
      preserveColor: true,
      bottomPivot: false,
      boost: 1.12,
      additive: false
    });
    // 2. 底座贴地猩红冲击环 + 魔气残阵
    this.ring(x, y + 0.08, z, r * 1.25, 0xe62972, 0.42, true);
    this.runeCircle(x, y, z, r * 1.05, 0.55, { palette: "blood", texUrl: VFX_ASSETS.abyssRune.url, rotSpeed: 3.2 });
    // 3. 妖紫猩红 HD-2D 点光源照亮周围战场
    this.flashLight(x, y + 1.6, z, 0xd82a78, 7.5, 11.5, 0.42);
    // 4. 魔煞黑红火星飞溅
    this.burst(x, y + 0.4, z, 22, {
      color: [0xff4a88, 0xa81cf0, 0x3b0c4f, 0xffd0e6],
      glow: 1, speed: 5.2, life: 0.56, size: 0.13, grav: 5, drag: 1.8, up: 1.4, spread: 0.6
    });
  }

  /** Boss 妖王二阶段狂暴 / 召魔演出 */
  bossRage(x, y, z, r = 3.8, palette = "abyss") {
    this.runeCircle(x, y, z, r, 0.95, { palette, texUrl: VFX_ASSETS.abyssRune.url, rotSpeed: -2.8 });
    this.abyssEruption(x, y, z, 2.5);
    this.shieldDome(x, y, z, r * 0.72, 0.52, { palette: "blood", expand: 0.55 });
    this.flashLight(x, y + 2.0, z, 0xff2a5a, 9.0, 14, 0.55);
  }

  /** Boss 360° 旋风重斩（完整圆周水墨剑气弧面） */
  bossSpinSlash(x, y, z, r = 3.4, palette = "blood") {
    this.slashArc(x, y, z, 0, { palette, radius: r, arc: Math.PI * 1.92, dir: 1, tilt: 0.08, life: 0.30, yOff: 0.85 });
    this.slashArc(x, y, z, Math.PI, { palette: "abyss", radius: r * 0.76, arc: Math.PI * 1.65, dir: -1, tilt: -0.06, life: 0.26, yOff: 1.08 });
    this.flashLight(x, y + 1.0, z, 0xff4a6a, 5.5, 9, 0.25);
  }

  /** Boss 泰山压顶跃击重砸 */
  bossLeapSlam(x, y, z, r = 3.0, palette = "fire") {
    this.shieldDome(x, y, z, r * 0.75, 0.36, { palette, expand: 0.45 });
    this.ring(x, y + 0.1, z, r * 1.15, 0xff7a3a, 0.42, true);
    this.dust(x, y + 0.08, z, 18);
    this.burst(x, y + 0.3, z, 16, { color: [0xffaa24, 0xe83b12, 0xfff4bd], glow: 1, speed: 5.8, life: 0.38, size: 0.14, grav: 11, drag: 1.6, up: 1.2 });
    this.flashLight(x, y + 1.0, z, 0xff7a30, 6.2, 10, 0.28);
  }

  /* ============================================================================
   * 4. 七大灵兽专属技能特效（接入 pets.js）
   * ============================================================================ */

  /** 赤焰幼狐：火球命中触发迷你烈焰爆炸 */
  petFoxHit(x, y, z) {
    this.flipbook(x, y + 0.95, z, {
      texUrl: VFX_ASSETS.alchemyBoom.url, cols: 4, rows: 4, frames: 16,
      size: 2.3, life: 0.62, palette: "fire", preserveColor: true, boost: 1.08
    });
    this.burst(x, y + 0.4, z, 14, { color: [0xffbe3b, 0xee4c1b, 0xfff4bd], glow: 1, speed: 4.4, life: 0.45, size: 0.11, grav: 5, up: 1.1 });
    this.flashLight(x, y + 0.9, z, 0xff7a28, 5.0, 8, 0.26);
  }

  /** 青鸾雏鸟：翡翠青灵八卦治愈阵 + 升腾灵光柱 */
  petLuanHeal(x, y, z) {
    this.runeCircle(x, y, z, 1.75, 0.75, { palette: "wood", texUrl: VFX_ASSETS.thunderRune.url, rotSpeed: 1.8 });
    this.pillar(x, y, z, 0x4de08a, 0.58);
    this.sparkle(x, y + 0.8, z, 0x8be0c8, 16);
    this.flashLight(x, y + 1.2, z, 0x6ef0a8, 4.6, 8, 0.42);
  }

  /** 玄龟：立体青玉灵甲护盾穹顶跟随护主 */
  petTurtleShield(x, y, z, follow = null) {
    this.shieldDome(x, y, z, 1.35, 0.95, { palette: "wood", expand: 0.1, follow });
    this.runeCircle(x, y, z, 1.55, 0.65, { palette: "wood", texUrl: VFX_ASSETS.thunderRune.url, rotSpeed: -1.4, follow });
    this.flashLight(x, y + 1.0, z, 0x72e6a4, 4.2, 7.5, 0.35);
  }

  /** 白虎幼崽：金煞交叉双水墨利爪破甲斩 */
  petTigerSlash(x, y, z, face) {
    this.slashArc(x, y, z, face, { palette: "gold", radius: 1.7, arc: Math.PI * 0.82, dir: 1, tilt: 0.38, life: 0.24, yOff: 0.75 });
    this.slashArc(x, y, z, face, { palette: "gold", radius: 1.65, arc: Math.PI * 0.82, dir: -1, tilt: -0.38, life: 0.24, yOff: 0.75 });
    this.burst(x, y + 0.7, z, 12, { color: [0xffe484, 0xffffff, 0xe09419], glow: 1, speed: 4.8, life: 0.3, size: 0.11, grav: 3 });
    this.flashLight(x, y + 0.8, z, 0xffd260, 4.2, 7, 0.2);
  }

  /** 雷豹：迷你 3D 锯齿雷击瞬劈眩晕 */
  petLeopardZap(x, y, z) {
    const bGeo = createLightningBoltGeo({ height: 5.2, segments: 8, jitter: 0.65, widthTop: 0.28, widthBottom: 0.14, branches: 3 });
    const bm = new THREE.Mesh(bGeo, createLightningMat({ palette: "thunder", fps: 18, boost: 1.15 }));
    bm.position.set(x, y + 0.04, z);
    this.spawnMesh(bm, { life: 0.30, disposeGeo: true });
    this.ring(x, y + 0.08, z, 1.45, 0xc79bff, 0.26, true);
    this.sparkle(x, y + 0.8, z, 0xd8c0ff, 14);
    this.flashLight(x, y + 1.2, z, 0xb288ff, 5.2, 8, 0.24);
  }

  /** 噬金虫：猩红噬咬 + 灵血粒子流向主角回血 */
  petBeetleDrain(fxX, fxY, fxZ, toX, toY, toZ) {
    this.ring(fxX, fxY + 0.6, fxZ, 1.1, 0xff4a72, 0.24, true);
    this.flashLight(fxX, fxY + 0.7, fxZ, 0xff3058, 3.8, 6, 0.2);
    const dx = toX - fxX, dy = (toY + 0.9) - (fxY + 0.7), dz = toZ - fxZ;
    for (let i = 0; i < 10; i++) {
      const sp = 1.6 + Math.random() * 0.8;
      this.add({
        x: fxX + (Math.random() - 0.5) * 0.4, y: fxY + 0.7 + (Math.random() - 0.5) * 0.4, z: fxZ + (Math.random() - 0.5) * 0.4,
        vx: dx * sp + (Math.random() - 0.5) * 1.4, vy: dy * sp + 1.2, vz: dz * sp + (Math.random() - 0.5) * 1.4,
        life: 0.48 + Math.random() * 0.18, size: 0.12, color: i % 2 ? 0xff4a72 : 0xffe0e8, glow: 1, grav: 2.5, drag: 0.8, shrink: true
      });
    }
  }

  /** 鲲鹏幼崽：玄冰海潮双层扩散穹顶 + 一键换玄冰色巨浪爆 */
  petKunTide(x, y, z, r = 3.2) {
    this.shieldDome(x, y, z, r * 0.82, 0.46, { palette: "ice", expand: 0.42 });
    this.flipbook(x, y + r * 0.55, z, {
      texUrl: VFX_ASSETS.alchemyBoom.url, cols: 4, rows: 4, frames: 16,
      size: r * 1.95, life: 0.68, palette: "ice", preserveColor: false, boost: 1.12
    });
    this.ring(x, y + 0.1, z, r * 1.15, 0x7ac8ff, 0.42, true);
    this.burst(x, y + 0.3, z, 20, { color: [0xffffff, 0xa8e0ff, 0x3b8ff0], glow: 1, speed: 5.6, life: 0.48, size: 0.13, grav: 8, up: 1.0 });
    this.flashLight(x, y + 1.4, z, 0x62c4ff, 6.2, 11, 0.34);
  }

  /* ============================================================================
   * 5. 丹房成丹与炸炉特效（使用 Google Flow alchemy_boom.png + rune_thunder.png）
   * ============================================================================ */

  /** 丹房成丹：耀金八卦丹阵 + 金光气旋 + 一键换金霞瑞爆 + 仙光点光源 */
  alchemySuccess(x, y, z) {
    this.runeCircle(x, y, z, 2.5, 0.95, { palette: "gold", texUrl: VFX_ASSETS.thunderRune.url, rotSpeed: 2.0 });
    const vMat = createFlowScrollMat({ palette: "gold", scroll: [1.4, -2.8], scale: [3.2, 2.4], fps: 12, pixelGrid: 30, edgeFadeU: 0, edgeFadeV: 0.22, boost: 1.12 });
    const vm = new THREE.Mesh(getVortexGeo({ rBottom: 0.4, rTop: 1.9, height: 3.4 }), vMat);
    vm.position.set(x, y + 0.05, z);
    this.spawnMesh(vm, { life: 0.78, update: (fx, k) => { vm.rotation.y = k * 4.2; } });
    this.flipbook(x, y + 1.25, z, {
      texUrl: VFX_ASSETS.alchemyBoom.url, cols: 4, rows: 4, frames: 16,
      size: 3.4, life: 0.78, palette: "gold", preserveColor: false, boost: 1.12
    });
    this.sparkle(x, y + 1.0, z, 0xffe9a0, 26);
    this.flashLight(x, y + 1.6, z, 0xffdf7a, 7.2, 11, 0.55);
  }

  /** 丹房炸炉：Google Flow Veo 原色赛璐璐烈焰大爆炸 + 外围翻涌像素黑烟 + 震屏红光 */
  alchemyExplode(x, y, z) {
    this.flipbook(x, y + 1.85, z, {
      texUrl: VFX_ASSETS.alchemyBoom.url, cols: 4, rows: 4, frames: 16,
      size: 4.8, life: 0.95, palette: "fire", preserveColor: true, boost: 1.08
    });
    this.ring(x, y + 0.09, z, 3.2, 0xff6a24, 0.40, true);
    this.flashLight(x, y + 1.5, z, 0xff621a, 8.8, 13, 0.45);
    // 外环升腾像素黑烟（避开正中央火球主体，在四周与上方翻滚烘托炸炉喜感与层次）
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * 6.283, r = 1.05 + Math.random() * 0.85;
      this.add({
        x: x + Math.cos(a) * r, y: y + 0.4 + Math.random() * 0.8, z: z + Math.sin(a) * r,
        vx: Math.cos(a) * (1.8 + Math.random() * 1.6), vy: 2.6 + Math.random() * 2.4, vz: Math.sin(a) * (1.8 + Math.random() * 1.6),
        life: 0.95 + Math.random() * 0.45, size: 0.16 + Math.random() * 0.10, grow: 0.95,
        color: i % 3 === 0 ? 0x2a2426 : 0x4d403d, color2: 0x1a1719, grav: -0.7, drag: 1.9, shrink: false, spin: 2.4
      });
    }
    this.burst(x, y + 0.4, z, 22, { color: [0xffbe3b, 0xe83b12, 0xfff4bd], glow: 1, speed: 6.4, life: 0.52, size: 0.12, grav: 11, drag: 1.4, up: 1.4 });
  }

  /* ============================================================================
   * 6. 九天渡劫天象大演出（三幕式全屏压暗 + 旋转劫云环 + 三连天劫 + 破境金爆）
   * ============================================================================ */

  /**
   * 触发九天渡劫完整三幕天象：
   *  - 0.00s：天色骤暗雷云压顶、高空 3D 旋转劫云涡环显现、脚下金紫双重八卦劫阵展开
   *  - 0.35s / 0.85s / 1.35s：连续三道九天劫雷劈落（紫霄→紫霄→紫金大劫雷）
   *  - 1.80s：渡劫成仙（耀金天色 + 金霞大爆 + 贯穿天地金光柱）或渡劫失败（黑潮魔火反噬）
   */
  tribulation(x, y, z, { success = true, onShake = null, onBolt = null, onFinish = null } = {}) {
    // 1. 压暗天色 1.85 秒
    this.skyMod.darkT = 1.85;
    this.skyMod.darkDur = 1.85;

    // 2. 高空压顶旋转劫云环（悬停在头顶 y + 4.8，黑紫墨云带雷电闪烁）
    const cMat = createFlowScrollMat({
      palette: "cloud", scroll: [1.2, -0.8], scale: [3.2, 2.2], fps: 10, pixelGrid: 36, edgeFadeU: 0, edgeFadeV: 0.24, boost: 1.05
    });
    const cm = new THREE.Mesh(getTribulationCloudGeo({ innerR: 0.75, outerR: 4.8, height: 1.5 }), cMat);
    cm.position.set(x, y + 4.8, z);
    this.spawnMesh(cm, {
      life: 2.15,
      update: (fx, k) => {
        cm.rotation.y = k * 3.6;
        const sc = k < 0.15 ? 0.5 + (k / 0.15) * 0.5 : (k > 0.82 ? 1.0 + (k - 0.82) * 1.4 : 1.0);
        cm.scale.set(sc, 1.0, sc);
      }
    });

    // 3. 脚下金紫双重八卦渡劫大阵
    this.runeCircle(x, y, z, 4.2, 2.05, { palette: "thunder", texUrl: VFX_ASSETS.thunderRune.url, rotSpeed: 1.5 });
    this.runeCircle(x, y + 0.04, z, 2.8, 2.05, { palette: "gold", texUrl: VFX_ASSETS.thunderRune.url, rotSpeed: -2.2 });

    // 4. 三连天劫雷劈落时间轴
    const strikes = [
      { at: 0.35, ox: -0.5, oz: 0.35, r: 2.2, pal: "thunder", sc: 0.95 },
      { at: 0.85, ox: 0.55, oz: -0.35, r: 2.5, pal: "thunder", sc: 1.08 },
      { at: 1.35, ox: 0.0,  oz: 0.0,   r: 3.1, pal: "gold",    sc: 1.22 }
    ];
    for (let i = 0; i < strikes.length; i++) {
      const st = strikes[i];
      this.schedule(st.at, () => {
        this.thunderStrike(x + st.ox, y, z + st.oz, st.r, { palette: st.pal, scale: st.sc });
        this.skyMod.flash = i === 2 ? 1.0 : 0.65;
        if (onShake) onShake(i === 2 ? 0.62 : 0.38);
        if (onBolt) onBolt(i);
      });
    }

    // 5. 终幕：成仙金光冲天 / 冲关失败魔火反噬
    this.schedule(1.78, () => {
      this.skyMod.darkT = 0;
      if (success) {
        this.skyMod.goldT = 1.1;
        this.skyMod.flash = 0.85;
        this.alchemySuccess(x, y, z);
        this.pillar(x, y, z, 0xffe484, 1.15);
        this.levelUp(x, y, z);
        if (onShake) onShake(0.5);
      } else {
        this.abyssEruption(x, y, z, 2.6);
        this.alchemyExplode(x, y, z);
        if (onShake) onShake(0.6);
      }
      if (onFinish) onFinish(success);
    });
  }

  /* ---------- 通用原有方法（全面向后兼容） ---------- */
  levelUp(x, y, z) {
    for (let i = 0; i < 46; i++) {
      const a = i / 46 * 6.283 * 3, r = 0.3 + (i / 46) * 0.9;
      this.add({ x: x + Math.cos(a) * r, y: y + 0.1, z: z + Math.sin(a) * r, vx: 0, vy: 2.2 + Math.random() * 2.4, vz: 0, life: 1.0 + Math.random() * 0.5, size: 0.11, color: i % 3 ? 0xffe9a0 : 0xffffff, glow: 1, grav: -1.5, shrink: true });
    }
    this.runeCircle(x, y, z, 3.0, 0.95, { palette: "gold", texUrl: VFX_ASSETS.thunderRune.url, rotSpeed: 1.5 });
    this.ring(x, y + 0.1, z, 3.4, 0xffe9a0, 0.6);
    this.pillar(x, y, z, 0xfff2c0, 0.9);
    this.flashLight(x, y + 2.0, z, 0xffe492, 6.2, 11, 0.65);
  }

  ring(x, y, z, r, color, life = 0.35, fast = false) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 20), glowMat(color, 0.9));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.layers.set(LAYER_FX); this.scene.add(m);
    this.rings.push({ m, t: 0, life, r, fast });
  }

  pillar(x, y, z, color, life = 0.6) {
    const pal = guessPalette(color);
    const mat = createFlowScrollMat({
      palette: pal, scroll: [0.3, -3.2], scale: [3.2, 2.4], fps: 12, pixelGrid: 30, edgeFadeU: 0, edgeFadeV: 0.20, boost: 1.05
    });
    const m = new THREE.Mesh(getPillarGeo({ rBottom: 0.56, rTop: 0.42, height: 8.4 }), mat);
    m.position.set(x, y, z);
    this.spawnMesh(m, {
      life,
      update: (fx, k) => { const sc = 0.88 + k * 0.58; m.scale.set(sc, 1.0, sc); m.rotation.y = k * 1.8; }
    });
  }

  telegraph(x, y, z, r, life, color = 0xff5a3a) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.06, z); m.scale.setScalar(r); m.layers.set(LAYER_FX); this.scene.add(m);
    const edge = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }));
    edge.rotation.x = -Math.PI / 2; edge.position.copy(m.position); edge.position.y += 0.01; edge.scale.setScalar(r); edge.layers.set(LAYER_FX); this.scene.add(edge);
    this.rings.push({ m, t: 0, life, tele: 1, edge, r });
  }

  trail(tipObj, rootObj, color = 0xdff3ff, len = 11) {
    const n = len, geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    const idx = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    geo.setIndex(idx);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.frustumCulled = false; m.layers.set(LAYER_FX); this.scene.add(m);
    const tr = { m, tipObj, rootObj, n, pts: [], pool: Array.from({ length: n }, () => [new THREE.Vector3(), new THREE.Vector3()]), on: false, color: new THREE.Color(color) };
    this.trails.push(tr);
    return tr;
  }

  /** 飞行物：棱面飞剑 / 立体新月剑芒 / 太极双星弹 / 养剑葫弧线灵剑 / 爆炎火鸦 / 燃烧火球 / 自定义3D弹体 / 箭矢 */
  projectile(o) {
    const g = new THREE.Group();
    const col = o.color || 0xbfe9ff;
    if (o.kind === "custom" && o.mesh) {
      o.mesh.traverse((ch) => { if (ch.isMesh) ch.layers.set(LAYER_FX); });
      g.add(o.mesh);
      g.userData.sharedGeo = !!o.sharedGeo;
    } else if (o.kind === "crescent") {
      // 剑修第4段离体半月剑气 / 刀修断岳刀罡：深墨外描边衬托 + 高饱和荧光弯月 + 灼白内芯
      const sc = o.scale || 1;
      const rim = new THREE.Mesh(getCrescentWaveGeo({ radius: 1.38, width: 0.56, thickness: 0.14 }), new THREE.MeshBasicMaterial({ color: 0x18141c, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide }));
      rim.scale.setScalar(sc * 1.03); rim.position.y = -0.02; rim.layers.set(LAYER_FX); g.add(rim);
      const outer = new THREE.Mesh(getCrescentWaveGeo(), glowMat(col, 0.96));
      outer.scale.setScalar(sc); outer.layers.set(LAYER_FX); g.add(outer);
      const inner = new THREE.Mesh(getCrescentWaveGeo({ radius: 1.24, width: 0.36, thickness: 0.09 }), glowMat(0xffffff, 0.96));
      inner.scale.setScalar(sc); inner.layers.set(LAYER_FX); g.add(inner);
      if (o.tilt) g.rotation.z = o.tilt;
      g.userData.sharedGeo = true;
    } else if (o.kind === "starbolt") {
      // 纯法修第1段太极双星灵弹：加粗深墨外框 + 亮荧光壳 + 灼白星核 + 双旋转阴阳环
      const outline = new THREE.Mesh(getOrbGeo(0.29), new THREE.MeshBasicMaterial({ color: 0x18141c, side: THREE.BackSide })); outline.layers.set(LAYER_FX); g.add(outline);
      const core = new THREE.Mesh(getOrbGeo(0.18), glowMat(0xffffff, 0.98)); core.layers.set(LAYER_FX); g.add(core);
      const shell = new THREE.Mesh(getOrbGeo(0.26), glowMat(col, 0.84)); shell.layers.set(LAYER_FX); g.add(shell);
      const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.036, 5, 14), glowMat(col, 0.94));
      const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.028, 5, 14), glowMat(0xfff4c2, 0.92));
      ringB.rotation.x = Math.PI / 2;
      ringA.layers.set(LAYER_FX); ringB.layers.set(LAYER_FX);
      g.add(ringA, ringB);
      g.userData.ringA = ringA; g.userData.ringB = ringB;
      g.userData.ownToruses = [ringA, ringB];
      g.userData.sharedGeo = true;
    } else if (o.kind === "gourd_sword") {
      // 养剑葫芦专属微缩流光灵剑（深墨双描边外衬 + 荧光彩刃 + 灼白剑芯）
      const sc = o.scale || 0.86;
      const rim = new THREE.Mesh(getSwordBladeGeo(), new THREE.MeshBasicMaterial({ color: 0x18141c, side: THREE.BackSide }));
      rim.scale.set(sc * 1.02, sc * 1.02, sc * 1.12); rim.layers.set(LAYER_FX); g.add(rim);
      const blade = new THREE.Mesh(getSwordBladeGeo(), glowMat(col, 0.98));
      blade.scale.set(sc * 0.86, sc * 0.86, sc * 1.06); blade.layers.set(LAYER_FX); g.add(blade);
      const core = new THREE.Mesh(getSwordBladeGeo(), glowMat(0xffffff, 0.96));
      core.scale.set(sc * 0.42, sc * 0.62, sc * 0.98); core.layers.set(LAYER_FX); g.add(core);
      if (o.gilded) {
        const halo = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.028, 5, 12), glowMat(0xffe678, 0.95));
        halo.position.z = -0.15; halo.layers.set(LAYER_FX); g.add(halo);
        g.userData.halo = halo; g.userData.ownToruses = [halo];
      }
      g.userData.sharedGeo = true;
    } else if (o.kind === "flamecrow") {
      // 三昧真火环爆炎火鸦：赤金火焰核 + 展翼火羽双翅 + 炙炎尾焰
      const body = new THREE.Mesh(getOrbGeo(0.24), glowMat(0xff5a18, 0.95)); body.scale.set(0.9, 0.8, 1.55); body.layers.set(LAYER_FX); g.add(body);
      const core = new THREE.Mesh(getOrbGeo(0.14), glowMat(0xfff4b8, 0.95)); core.scale.set(0.8, 0.8, 1.4); core.layers.set(LAYER_FX); g.add(core);
      const wingL = new THREE.Mesh(getCrescentWaveGeo({ radius: 0.72, width: 0.32, thickness: 0.08, arc: Math.PI * 0.72, seg: 10 }), glowMat(0xff9c2a, 0.88));
      wingL.rotation.set(0, -0.35, 0.42); wingL.position.set(-0.22, 0.04, -0.05); wingL.layers.set(LAYER_FX); g.add(wingL);
      const wingR = new THREE.Mesh(getCrescentWaveGeo({ radius: 0.72, width: 0.32, thickness: 0.08, arc: Math.PI * 0.72, seg: 10 }), glowMat(0xff9c2a, 0.88));
      wingR.rotation.set(0, 0.35, -0.42); wingR.position.set(0.22, 0.04, -0.05); wingR.layers.set(LAYER_FX); g.add(wingR);
      g.userData.wings = [wingL, wingR];
      g.userData.sharedGeo = true;
    } else if (o.kind === "sword") {
      const rim = new THREE.Mesh(getSwordBladeGeo(), new THREE.MeshBasicMaterial({ color: 0x18141c, side: THREE.BackSide }));
      rim.scale.set(1.18, 1.18, 1.06); rim.layers.set(LAYER_FX); g.add(rim);
      const blade = new THREE.Mesh(getSwordBladeGeo(), glowMat(col, 0.98)); blade.layers.set(LAYER_FX); g.add(blade);
      const core = new THREE.Mesh(getSwordBladeGeo(), glowMat(0xffffff, 0.96)); core.scale.set(0.48, 0.68, 0.92); core.layers.set(LAYER_FX); g.add(core);
      g.userData.sharedGeo = true;
    } else if (o.kind === "fireball") {
      // 双描边元气火球弹幕：深墨外廓 + 炽橙光层 + 纯白亮芯
      const rim = new THREE.Mesh(getOrbGeo(0.32), new THREE.MeshBasicMaterial({ color: 0x1c1218, side: THREE.BackSide })); rim.layers.set(LAYER_FX); g.add(rim);
      const outer = new THREE.Mesh(getOrbGeo(0.27), new THREE.MeshBasicMaterial({ color: 0xff5a18 })); outer.layers.set(LAYER_FX); g.add(outer);
      const inner = new THREE.Mesh(getOrbGeo(0.17), new THREE.MeshBasicMaterial({ color: 0xfff8cc })); inner.layers.set(LAYER_FX); g.add(inner);
      g.userData.sharedGeo = true;
    } else {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.7), new THREE.MeshBasicMaterial({ color: 0x5a4028 })); b.layers.set(LAYER_FX); g.add(b);
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.14), new THREE.MeshBasicMaterial({ color: 0xd8d0c0 })); h.position.z = 0.38; h.layers.set(LAYER_FX); g.add(h);
    }
    g.position.set(o.x, o.y, o.z); this.scene.add(g);
    const p = Object.assign({ g, t: 0, life: 1.6, speed: 14, delay: 0 }, o);
    g.rotation.y = Math.atan2(p.dx, p.dz); g.visible = p.delay <= 0;
    this.objs.push(p);
    return p;
  }

  /** 剑修3段直刺 / 体修3段铁山靠：立体螺旋破空罡锥前冲 */
  spiralThrust(x, y, z, yaw, { palette = "sword", color = 0xa8f2ff, length = 2.6, rBase = 0.5, life = 0.28, speed = 4.2 } = {}) {
    const grp = new THREE.Group();
    grp.position.set(x, y + 1.0, z);
    grp.rotation.y = yaw;
    const matOuter = createFlowScrollMat({ palette, scroll: [2.8, -4.5], scale: [2.4, 2.2], fps: 14, pixelGrid: 28, edgeFadeU: 0, edgeFadeV: 0.14, boost: 1.25 });
    const cone = new THREE.Mesh(getSpiralConeGeo({ length, rBase }), matOuter);
    cone.layers.set(LAYER_FX);
    const coreMat = glowMat(color, 0.72);
    const core = new THREE.Mesh(getSpiralConeGeo({ length: length * 0.92, rBase: rBase * 0.42 }), coreMat);
    core.layers.set(LAYER_FX);
    grp.add(cone, core);
    const dx = Math.sin(yaw), dz = Math.cos(yaw);
    this.spawnMesh(grp, {
      life, sharedGeo: true,
      update: (f, k, dt) => {
        if (matOuter.uniforms) { matOuter.uniforms.uTime.value = f.t; matOuter.uniforms.uProgress.value = k; }
        coreMat.opacity = 0.75 * (1 - k);
        grp.position.x += dx * speed * dt * (1 - k * 0.5);
        grp.position.z += dz * speed * dt * (1 - k * 0.5);
        cone.rotation.z = k * 7.5;
        core.rotation.z = -k * 5.2;
        const sc = 0.75 + Math.sin(Math.min(1, k * 1.4) * Math.PI * 0.65) * 0.48;
        grp.scale.set(sc * (1 - k * 0.3), sc * (1 - k * 0.3), 0.75 + k * 0.6);
      }
    });
    // 破风气环（竖直套在尖锥基部）
    const rMat = glowMat(color, 0.85);
    const rMesh = new THREE.Mesh(new THREE.RingGeometry(rBase * 0.65, rBase * 1.08, 18), rMat);
    rMesh.position.set(x + dx * 0.4, y + 1.0, z + dz * 0.4);
    rMesh.rotation.y = yaw;
    rMesh.layers.set(LAYER_FX);
    this.spawnMesh(rMesh, {
      life: life * 0.9, disposeGeo: true,
      update: (f, k) => {
        rMesh.scale.setScalar(0.6 + k * 1.45);
        rMat.opacity = 0.85 * (1 - k);
      }
    });
  }

  /** 刀修第3段断岳重劈：地面熔岩裂隙刀痕 + 立体喷涌火浪 */
  moltenSlash(x, y, z, yaw, { length = 3.2, color = 0xff621a, life = 0.78 } = {}) {
    const grp = new THREE.Group();
    grp.position.set(x, y + 0.06, z);
    grp.rotation.y = yaw;
    // 1. 熔岩裂地主痕（加色热核 + 暗红岩缝外晕）
    const crackMat = glowMat(0xffd25a, 0.94);
    const crack = new THREE.Mesh(new THREE.PlaneGeometry(0.32, length), crackMat);
    crack.rotation.x = -Math.PI / 2; crack.position.z = length * 0.42; crack.layers.set(LAYER_FX);
    const glowEdgeMat = glowMat(color, 0.68);
    const glowEdge = new THREE.Mesh(new THREE.PlaneGeometry(0.88, length * 1.08), glowEdgeMat);
    glowEdge.rotation.x = -Math.PI / 2; glowEdge.position.set(0, -0.01, length * 0.42); glowEdge.layers.set(LAYER_FX);
    // 2. 沿裂缝竖立喷涌的双片立体火浪弧
    const waveMat = createFlowScrollMat({ palette: "fire", scroll: [0.5, -3.4], scale: [2.6, 1.8], fps: 12, pixelGrid: 28, edgeFadeU: 0.14, edgeFadeV: 0.16, boost: 1.25 });
    const wave = new THREE.Mesh(getCrescentWaveGeo({ radius: length * 0.46, width: 0.85, thickness: 0.24, arc: Math.PI * 0.88 }), waveMat);
    wave.rotation.set(Math.PI / 2, 0, Math.PI / 2);
    wave.position.set(0, 0.25, length * 0.42);
    wave.layers.set(LAYER_FX);
    grp.add(glowEdge, crack, wave);
    this.spawnMesh(grp, {
      life, disposeGeo: true,
      update: (f, k) => {
        if (waveMat.uniforms) { waveMat.uniforms.uTime.value = f.t; waveMat.uniforms.uProgress.value = k; }
        const waveEnv = Math.sin(Math.min(1, k * 1.55) * Math.PI);
        wave.scale.set(0.6 + k * 0.7, 0.25 + waveEnv * 1.15, 0.7 + k * 0.55);
        crackMat.opacity = 0.94 * (1 - k * k);
        glowEdgeMat.opacity = 0.68 * (1 - k);
      }
    });
    // 沿裂隙迸射灼热岩块与火星
    const dx = Math.sin(yaw), dz = Math.cos(yaw);
    this.rockBurst(x + dx * length * 0.45, y + 0.1, z + dz * length * 0.45, 7, { color: 0x4a2a24, hot: true });
    this.burst(x + dx * length * 0.45, y + 0.3, z + dz * length * 0.45, 16, { color: [0xfff2a8, 0xff7e26, 0xd82814], glow: 1, speed: 5.2, life: 0.48, size: 0.12, grav: 9, up: 1.5 });
  }

  /** 纯法修第3段天象阵盘 + 灵柱轰落（立体八卦悬浮框 + 旋转符文盘 + 贯天灵柱） */
  baguaSkyStrike(x, y, z, radius = 2.6, { palette = "gold", color = 0xffe484, life = 0.85 } = {}) {
    this.runeCircle(x, y, z, radius * 1.18, life, { palette, texUrl: VFX_ASSETS.thunderRune.url, rotSpeed: 1.8 });
    const grp = new THREE.Group();
    grp.position.set(x, y + 3.4, z);
    const fMat = glowMat(color, 0.92);
    const frame = new THREE.Mesh(getBaguaFrameGeo(radius * 0.78), fMat);
    frame.layers.set(LAYER_FX);
    const innerMat = createRuneCircleMat({ palette, texUrl: VFX_ASSETS.thunderRune.url, rotSpeed: -2.4, boost: 1.25 });
    const disc = new THREE.Mesh(getRuneDiscGeo(radius * 0.72), innerMat);
    disc.layers.set(LAYER_FX);
    grp.add(frame, disc);
    this.spawnMesh(grp, {
      life: life * 0.92, sharedGeo: true,
      update: (f, k) => {
        if (innerMat.uniforms) { innerMat.uniforms.uTime.value = f.t; innerMat.uniforms.uProgress.value = k; }
        grp.rotation.y = k * 3.2;
        const sc = k < 0.18 ? 0.35 + (k / 0.18) * 0.75 : (1.1 - k * 0.18);
        grp.scale.setScalar(sc);
        fMat.opacity = 0.92 * (1 - Math.max(0, (k - 0.65) / 0.35));
      }
    });
    this.pillar(x, y, z, color, life * 0.72);
    this.flashLight(x, y + 1.8, z, color, 6.2, 10, 0.42);
  }

  /** 体修崩山 / 刀修裂地：3D 崩裂碎岩四散抛飞 */
  rockBurst(x, y, z, count = 10, { color = 0x6a5c4c, hot = false, radius = 0.45, power = 5.4, life = 0.68 } = {}) {
    const geo = getRockChunkGeo();
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const spd = power * (0.55 + Math.random() * 0.65);
      const vy0 = 3.8 + Math.random() * 3.4;
      const mat = hot && i % 2 === 0
        ? new THREE.MeshBasicMaterial({ color: 0xff7832, transparent: true, opacity: 1 })
        : new THREE.MeshLambertMaterial({ color, flatShading: true, transparent: true, opacity: 1 });
      const m = new THREE.Mesh(geo, mat);
      const sc = 0.65 + Math.random() * 0.85;
      m.scale.setScalar(sc);
      m.position.set(x + Math.cos(a) * radius, y + 0.14, z + Math.sin(a) * radius);
      m.layers.set(LAYER_FX);
      let vx = Math.cos(a) * spd, vy = vy0, vz = Math.sin(a) * spd;
      const rx = (Math.random() - 0.5) * 14, rz = (Math.random() - 0.5) * 14;
      this.spawnMesh(m, {
        life: life * (0.8 + Math.random() * 0.35), sharedGeo: true,
        update: (f, k, dt) => {
          vy -= 14.5 * dt;
          m.position.x += vx * dt; m.position.y += vy * dt; m.position.z += vz * dt;
          const gy = this.groundH(m.position.x, m.position.z) + 0.08 * sc;
          if (m.position.y < gy) { m.position.y = gy; vy *= -0.28; vx *= 0.65; vz *= 0.65; }
          m.rotation.x += rx * dt; m.rotation.z += rz * dt;
          if (k > 0.68) mat.opacity = 1 - (k - 0.68) / 0.32;
        }
      });
    }
  }

  update(dt, cam) {
    this.clock += dt;

    // 0. 推进确定性延时事件（渡劫三幕连环天雷）与天色调制衰减
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const tm = this.timers[i]; if (!tm) continue;
      tm.t -= dt;
      if (tm.t <= 0) {
        this.timers.splice(i, 1);
        tm.fn();
      }
    }
    if (this.skyMod.darkT > 0) this.skyMod.darkT = Math.max(0, this.skyMod.darkT - dt);
    if (this.skyMod.goldT > 0) this.skyMod.goldT = Math.max(0, this.skyMod.goldT - dt);
    if (this.skyMod.flash > 0) this.skyMod.flash = Math.max(0, this.skyMod.flash - dt * 3.8);

    // 1. 更新 HD-2D 瞬时点光源池
    for (const s of this.lights) {
      if (s.life <= 0) continue;
      s.t += dt;
      const k = s.t / s.life;
      if (k >= 1) { s.life = 0; s.light.intensity = 0; s.light.position.y = -100; }
      else { s.light.intensity = s.maxI * (1 - k) * (1 - k); }
    }

    // 2. 更新程序化 3D Mesh & Shader & Flipbook 特效
    for (let i = this.meshFx.length - 1; i >= 0; i--) {
      const f = this.meshFx[i]; if (!f) continue;
      f.t += dt;
      const k = Math.min(1, f.t / f.life);
      const u = f.m.material?.uniforms;
      if (u) {
        if (u.uTime) u.uTime.value = f.t;
        if (u.uProgress) u.uProgress.value = k;
      }
      if (f.billboard && cam) f.m.quaternion.copy(cam.quaternion);
      if (f.update) f.update(f, k, dt);
      if (k >= 1 && this.meshFx[i] === f) {
        disposeTree(f.m, f.disposeGeo && !f.sharedGeo);
        this.meshFx.splice(i, 1);
      }
    }

    // 3. 更新御剑水墨长虹宽幅拖尾条带
    for (const rb of this.ribbons) {
      rb.mat.uniforms.uTime.value = this.clock;
      const L = rb.pts.length;
      if (L < 2) { rb.m.visible = false; continue; }
      rb.m.visible = true;
      const pos = rb.m.geometry.attributes.position.array;
      for (let i = 0; i < rb.n; i++) {
        const pt = rb.pts[Math.min(i, L - 1)];
        const o = i * 6;
        pos[o] = pt[0]; pos[o + 1] = pt[1]; pos[o + 2] = pt[2];
        pos[o + 3] = pt[3]; pos[o + 4] = pt[4]; pos[o + 5] = pt[5];
      }
      rb.m.geometry.attributes.position.needsUpdate = true;
    }

    // 4. 方块粒子
    let ns = 0, ng = 0;
    for (let i = this.P.length - 1; i >= 0; i--) {
      const p = this.P[i]; p.t += dt;
      if (p.t >= p.life) { this.P[i] = this.P[this.P.length - 1]; this.P.pop(); continue; }
      const dk = Math.max(0, 1 - p.drag * dt);
      p.vx *= dk; p.vz *= dk; p.vy = p.vy * dk - p.grav * dt;
      if (p.sway) p.vx += Math.sin(p.t * 3 + p.rot) * p.sway * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt;
      if (p.floor) { const gy = this.groundH(p.x, p.z) + 0.03; if (p.y < gy) { p.y = gy; p.vy = 0; p.vx = p.vz = 0; p.spin = 0; } }
    }
    for (const p of this.P) {
      const k = p.t / p.life, s = p.size * (p.shrink ? 1 - k * k : 1) * (p.grow ? 1 + k * p.grow : 1);
      _e.set(p.rot, p.rot * 0.7, 0); _q.setFromEuler(_e);
      _m.compose(_p.set(p.x, p.y, p.z), _q, _s.set(s, s, s));
      _c.set(p.color); if (p.color2) _c.lerp(_c2.set(p.color2), k);
      if (p.glow) { if (ng < MAXP) { const f = p.fade === false ? 1 : 1 - k; _c.multiplyScalar(f); this.glow.setMatrixAt(ng, _m); this.glow.setColorAt(ng, _c); ng++; } }
      else if (ns < MAXP) { this.solid.setMatrixAt(ns, _m); this.solid.setColorAt(ns, _c); ns++; }
    }
    this.solid.count = ns; this.glow.count = ng;
    this.solid.instanceMatrix.needsUpdate = this.glow.instanceMatrix.needsUpdate = true;
    if (this.solid.instanceColor) this.solid.instanceColor.needsUpdate = true;
    if (this.glow.instanceColor) this.glow.instanceColor.needsUpdate = true;

    // 5. 地面环 / 预警圈
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]; r.t += dt; const k = Math.min(1, r.t / r.life);
      if (r.tele) {
        r.m.material.opacity = 0.14 + 0.2 * Math.abs(Math.sin(r.t * 14));
        r.edge.material.opacity = 0.5 + 0.5 * k;
        const inner = r.r * k;
        r.m.scale.setScalar(Math.max(0.01, inner));
      } else {
        const e = r.fast ? 1 - (1 - k) * (1 - k) * (1 - k) : 1 - (1 - k) * (1 - k);
        r.m.scale.setScalar(0.2 + e * r.r);
        r.m.material.opacity = 0.9 * (1 - k);
      }
      if (k >= 1) {
        this.scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose();
        if (r.edge) { this.scene.remove(r.edge); r.edge.geometry.dispose(); r.edge.material.dispose(); }
        this.rings.splice(i, 1);
      }
    }

    // 6. 刀光条带
    for (const tr of this.trails) {
      if (tr.on) {
        const pair = tr.pts.length === tr.n ? tr.pts.pop() : tr.pool.pop();
        tr.tipObj.getWorldPosition(pair[0]); tr.rootObj.getWorldPosition(pair[1]); tr.pts.unshift(pair);
      } else if (tr.pts.length) tr.pool.push(tr.pts.pop());
      else { tr.m.visible = false; continue; }
      const pos = tr.m.geometry.attributes.position.array, col = tr.m.geometry.attributes.color.array, L = tr.pts.length;
      for (let i = 0; i < tr.n; i++) {
        const pt = tr.pts[Math.min(i, L - 1)], f = L > 1 && i < L ? Math.pow(1 - i / L, 0.82) : 0, o = i * 6;
        if (pt) { pos[o] = pt[0].x; pos[o + 1] = pt[0].y; pos[o + 2] = pt[0].z; pos[o + 3] = pt[1].x; pos[o + 4] = pt[1].y; pos[o + 5] = pt[1].z; }
        // 元气骑士风荧光像素刀光：外刃尖灼白亮核 + 刃身内缘高饱和荧光彩边
        const tipW = Math.min(1, f * 1.15);
        col[o]     = Math.min(1.4, (tr.color.r * 0.42 + 0.72) * tipW);
        col[o + 1] = Math.min(1.4, (tr.color.g * 0.42 + 0.72) * tipW);
        col[o + 2] = Math.min(1.4, (tr.color.b * 0.42 + 0.72) * tipW);
        col[o + 3] = tr.color.r * f * 0.68;
        col[o + 4] = tr.color.g * f * 0.68;
        col[o + 5] = tr.color.b * f * 0.68;
      }
      tr.m.geometry.attributes.position.needsUpdate = tr.m.geometry.attributes.color.needsUpdate = true;
      tr.m.visible = L > 1;
    }

    // 7. 飞行物（飞剑 / 火球 / 箭矢）
    for (let i = this.objs.length - 1; i >= 0; i--) {
      const p = this.objs[i]; if (!p) continue;
      if (p.delay > 0) {
        p.delay -= dt;
        if (p.delay <= 0) { p.g.visible = true; if (p.onLaunch) p.onLaunch(p); }
        else {
          if (p.follow) { const f = p.follow(); p.g.position.set(f.x, f.y, f.z); p.g.visible = true; p.g.rotation.y += dt * 9; }
          continue;
        }
      }
      p.t += dt;
      if (p.homing) {
        const tg = p.homing();
        if (tg) {
          const tx = tg.x - p.g.position.x, tz = tg.z - p.g.position.z, d = Math.hypot(tx, tz) || 1, k = Math.min(1, dt * 7);
          p.dx += (tx / d - p.dx) * k; p.dz += (tz / d - p.dz) * k;
          const n = Math.hypot(p.dx, p.dz) || 1; p.dx /= n; p.dz /= n;
        }
      }
      if (p.curve && p.t < 0.28) {
        // 养剑葫芦出鞘弧线偏移：离葫瞬间划出灵动弧线再收敛穿刺
        const cEnv = Math.sin((p.t / 0.28) * Math.PI);
        p.g.position.x += -p.dz * p.curve * cEnv * dt * 8.5;
        p.g.position.z += p.dx * p.curve * cEnv * dt * 8.5;
      }
      p.g.position.x += p.dx * p.speed * dt; p.g.position.z += p.dz * p.speed * dt;
      p.g.position.y += ((this.groundH(p.g.position.x, p.g.position.z) + (p.h || 0.9)) - p.g.position.y) * Math.min(1, dt * 8);
      p.g.rotation.y = Math.atan2(p.dx, p.dz);
      if (p.onUpdate) p.onUpdate(p, dt);
      if (p.kind === "sword" || p.kind === "gourd_sword") {
        if (p.g.userData.halo) p.g.userData.halo.rotation.z += dt * 12;
        if (Math.random() < 0.88) this.add({ x: p.g.position.x, y: p.g.position.y, z: p.g.position.z, vx: (Math.random() - 0.5) * 0.5, vy: 0.15, vz: (Math.random() - 0.5) * 0.5, life: 0.24, size: p.gilded ? 0.13 : 0.10, color: p.color || 0xbfe9ff, glow: 1, shrink: true });
      } else if (p.kind === "crescent") {
        if (Math.random() < 0.95) {
          const rx = -p.dz, rz = p.dx, off = (Math.random() - 0.5) * 1.4 * (p.scale || 1);
          this.add({ x: p.g.position.x + rx * off, y: p.g.position.y + (Math.random() - 0.5) * 0.25, z: p.g.position.z + rz * off, vx: -p.dx * 1.4, vy: 0.3, vz: -p.dz * 1.4, life: 0.26, size: 0.11, color: p.color || 0xa8f2ff, color2: 0xffffff, glow: 1, shrink: true });
        }
      } else if (p.kind === "starbolt") {
        const sgn = p.spinDir || 1;
        if (p.g.userData.ringA) p.g.userData.ringA.rotation.z += dt * 14 * sgn;
        if (p.g.userData.ringB) p.g.userData.ringB.rotation.y -= dt * 12 * sgn;
        // 旋转太极双星尾迹
        const ph = p.t * 18 * sgn;
        const ox = (-p.dz * Math.cos(ph)) * 0.18, oz = (p.dx * Math.cos(ph)) * 0.18, oy = Math.sin(ph) * 0.18;
        this.add({ x: p.g.position.x + ox, y: p.g.position.y + oy, z: p.g.position.z + oz, vx: 0, vy: 0.1, vz: 0, life: 0.24, size: 0.09, color: p.color || 0x7fe8ff, glow: 1, shrink: true });
        this.add({ x: p.g.position.x - ox, y: p.g.position.y - oy, z: p.g.position.z - oz, vx: 0, vy: 0.1, vz: 0, life: 0.22, size: 0.08, color: 0xfff4c2, glow: 1, shrink: true });
      } else if (p.kind === "flamecrow") {
        if (p.g.userData.wings) {
          const flap = Math.sin(p.t * 24) * 0.38;
          p.g.userData.wings[0].rotation.z = 0.42 + flap;
          p.g.userData.wings[1].rotation.z = -0.42 - flap;
        }
        if (Math.random() < 0.95) this.add({ x: p.g.position.x + (Math.random() - 0.5) * 0.3, y: p.g.position.y, z: p.g.position.z + (Math.random() - 0.5) * 0.3, vx: -p.dx * 1.6, vy: 0.9, vz: -p.dz * 1.6, life: 0.32, size: 0.15, color: 0xffd25a, color2: 0xd82810, glow: 1, shrink: true });
      } else if (p.kind === "fireball") {
        p.g.rotation.x += dt * 10;
        if (Math.random() < 0.9) this.add({ x: p.g.position.x, y: p.g.position.y, z: p.g.position.z, vx: (Math.random() - 0.5) * 1.2, vy: 0.8, vz: (Math.random() - 0.5) * 1.2, life: 0.28, size: 0.15, color: 0xffbe3b, color2: 0xd83214, glow: 1, shrink: true });
      }
      const dead = p.t > p.life || (p.hitTest && p.hitTest(p.g.position.x, p.g.position.z, p));
      if (dead && this.objs[i] === p) {
        disposeTree(p.g);
        this.objs.splice(i, 1);
      }
    }
  }

  cancelAttacks() {
    this.timers.length = 0;
    for (let i = this.objs.length - 1; i >= 0; i--) {
      if (this.objs[i].hostile) continue;
      disposeTree(this.objs[i].g); this.objs.splice(i, 1);
    }
  }

  clearProjectiles() {
    for (const p of this.objs) disposeTree(p.g);
    this.objs.length = 0;
  }

  // 可能在命中回调中触发切图或切磋结束，先撤销回调，再释放特效。
  reset() {
    this.timers.length = 0;
    this.clearProjectiles();
    for (const f of this.meshFx) disposeTree(f.m, f.disposeGeo && !f.sharedGeo);
    for (const r of this.rings) { disposeTree(r.m); disposeTree(r.edge); }
    this.meshFx.length = this.rings.length = this.P.length = this.solid.count = this.glow.count = 0;
    for (const tr of this.trails) { tr.on = tr.m.visible = false; tr.pool.push(...tr.pts); tr.pts.length = 0; }
    for (const rb of this.ribbons) { rb.pts.length = 0; rb.m.visible = false; }
    for (const s of this.lights) s.light.intensity = s.life = 0;
    this.skyMod.flash = this.skyMod.darkT = this.skyMod.goldT = 0;
  }

  /* ---------- 环境粒子（每帧按概率发射） ---------- */
  ambient(dt, W, cx, cz, t) {
    const near = (p, r = 26) => Math.abs(p[0] - cx) < r && Math.abs(p[2] - cz) < r;
    for (const p of W.petals) if (near(p) && Math.random() < dt * 5) this.add({ x: p[0] + (Math.random() - 0.5) * 2.4, y: p[1] + Math.random(), z: p[2] + (Math.random() - 0.5) * 2.4, vx: 0.5 + Math.random() * 0.5, vy: -0.5, vz: 0.25, life: 3.6, size: 0.07, color: Math.random() < 0.5 ? 0xf7b6cf : 0xfbd9e5, grav: 0.12, sway: 1.6, shrink: false, floor: 1, spin: 3 });
    for (const p of W.smoke) if (near(p, 34) && Math.random() < dt * 4) this.add({ x: p[0], y: p[1], z: p[2], vx: 0.3, vy: 0.8, vz: 0.1, life: 3.2, size: 0.2, grow: 1.6, color: 0xeae6de, color2: 0xbfc6cc, grav: -0.1, sway: 0.5, shrink: false, spin: 0.6 });
    for (const p of W.motes) if (near(p) && Math.random() < dt * 9) { const a = Math.random() * 6.283, r = Math.random() * 2; this.add({ x: p[0] + Math.cos(a) * r, y: p[1], z: p[2] + Math.sin(a) * r, vx: 0, vy: 0.7 + Math.random() * 0.8, vz: 0, life: 2.2, size: 0.06, color: 0x9ff2ff, glow: 1, shrink: true, spin: 0 }); }
    if (W.fire && near(W.fire)) {
      const f = W.fire;
      if (Math.random() < dt * 40) this.add({ x: f[0] + (Math.random() - 0.5) * 0.4, y: f[1] + 0.1, z: f[2] + (Math.random() - 0.5) * 0.4, vx: 0, vy: 1.4 + Math.random() * 1.2, vz: 0, life: 0.5, size: 0.2, color: 0xffc24a, color2: 0xd8401c, glow: 1, shrink: true, fade: false, spin: 3 });
      if (Math.random() < dt * 5) this.add({ x: f[0], y: f[1] + 0.6, z: f[2], vx: (Math.random() - 0.5) * 1.2, vy: 2.2, vz: (Math.random() - 0.5) * 1.2, life: 1.1, size: 0.05, color: 0xffd27a, glow: 1, grav: -0.5, shrink: true });
    }
    if (W.fall && near(W.fall, 30)) { const f = W.fall; for (let i = 0; i < 3; i++) if (Math.random() < dt * 30) this.add({ x: f[0] + Math.random() * 0.4, y: f[1], z: f[2] + (Math.random() - 0.5) * 4, vx: 1.6 + Math.random(), vy: 0.3, vz: 0, life: 1.4, size: 0.16, color: Math.random() < 0.5 ? 0xdff3ff : 0x9fd2e6, grav: 9, shrink: false, spin: 2 }); }
    // 漫天飘絮（跟随镜头）
    if (Math.random() < dt * 3) this.add({ x: cx + (Math.random() - 0.5) * 22, y: this.groundH(cx, cz) + 3 + Math.random() * 4, z: cz + (Math.random() - 0.5) * 22, vx: 0.6, vy: -0.25, vz: 0.2, life: 5, size: 0.045, color: 0xffffff, grav: 0, sway: 1.2, shrink: false, spin: 1 });
  }
}
