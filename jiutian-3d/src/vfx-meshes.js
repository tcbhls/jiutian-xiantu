// 程序化 3D 特效建模库（借鉴 VFXMeshLab 构造思路，纯代码生成带流向 UV 的低模特效几何体，零外部建模文件体积）
import { THREE } from "./gfx.js";

const _cache = new Map();

/** 带缓存取几何体：避免战斗高频释放技能时重复分配 BufferGeometry */
function cached(key, factory) {
  let g = _cache.get(key);
  if (!g) { g = factory(); g.userData.sharedGeo = true; _cache.set(key, g); }
  return g;
}

/**
 * 1. 弯月斩击弧面 / 剑气月牙（Slash Arc）
 * U: 沿挥砍方向 0(尾端) → 1(刃锋前端)
 * V: 从内刃 0 → 外弧 1（中间最厚/最亮，两端渐尖收细）
 */
export function getSlashArcGeo({
  innerR = 0.85,
  outerR = 2.05,
  arc = Math.PI * 0.88,
  seg = 22,
  lift = 0.16,
  taper = 0.88
} = {}) {
  const key = `slash:${innerR}:${outerR}:${arc.toFixed(3)}:${seg}:${lift}:${taper}`;
  return cached(key, () => {
    const pos = [], uvs = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const u = i / seg;
      const a = (u - 0.5) * arc;
      // 刃尾和刃尖自然收尖，中段最饱满（正弦包络）
      const env = Math.sin(u * Math.PI);
      const widthScale = (1 - taper) + taper * Math.pow(env, 0.55);
      const midR = (innerR + outerR) * 0.5;
      const halfW = (outerR - innerR) * 0.5 * widthScale;
      const rIn = midR - halfW;
      const rOut = midR + halfW;
      const ca = Math.cos(a), sa = Math.sin(a);
      const yCurve = (env - 0.5) * lift;

      // 内圈顶点 (v = 0)
      pos.push(sa * rIn, yCurve * 0.4, ca * rIn);
      uvs.push(u, 0);
      // 外圈顶点 (v = 1)
      pos.push(sa * rOut, yCurve, ca * rOut);
      uvs.push(u, 1);

      if (i < seg) {
        const b = i * 2;
        idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 2. 灵力光柱 / 天雷柱体（Open-Ended Tapered Pillar）
 * 底部在 y=0，顶部在 y=height；支持腰部鼓起或束腰，UV 沿柱面垂直流动（v: 0底 → 1顶）
 */
export function getPillarGeo({
  rBottom = 0.72,
  rTop = 0.56,
  height = 8.5,
  radSeg = 14,
  hSeg = 6,
  bulge = 0.0
} = {}) {
  const key = `pillar:${rBottom}:${rTop}:${height}:${radSeg}:${hSeg}:${bulge}`;
  return cached(key, () => {
    const pos = [], uvs = [], idx = [];
    for (let iy = 0; iy <= hSeg; iy++) {
      const v = iy / hSeg;
      const y = v * height;
      const r = THREE.MathUtils.lerp(rBottom, rTop, v) + Math.sin(v * Math.PI) * bulge;
      for (let ix = 0; ix <= radSeg; ix++) {
        const u = ix / radSeg;
        const a = u * Math.PI * 2;
        pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
        uvs.push(u * 2.0, v);
      }
    }
    const stride = radSeg + 1;
    for (let iy = 0; iy < hSeg; iy++) {
      for (let ix = 0; ix < radSeg; ix++) {
        const a = iy * stride + ix;
        const b = a + stride;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 3. 拧转气旋 / 聚灵风柱（Twisted Vortex Funnel）
 * 沿高度螺旋扭转，专供大招蓄力旋风、万剑剑阵气浪、雷劫漩涡
 */
export function getVortexGeo({
  rBottom = 0.45,
  rTop = 2.1,
  height = 3.2,
  twist = Math.PI * 1.4,
  radSeg = 16,
  hSeg = 8
} = {}) {
  const key = `vortex:${rBottom}:${rTop}:${height}:${twist.toFixed(2)}:${radSeg}:${hSeg}`;
  return cached(key, () => {
    const pos = [], uvs = [], idx = [];
    for (let iy = 0; iy <= hSeg; iy++) {
      const v = iy / hSeg;
      const y = v * height;
      const curve = Math.pow(v, 0.75);
      const r = THREE.MathUtils.lerp(rBottom, rTop, curve);
      const tw = v * twist;
      for (let ix = 0; ix <= radSeg; ix++) {
        const u = ix / radSeg;
        const a = u * Math.PI * 2 + tw;
        pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
        uvs.push(u * 2.0, v);
      }
    }
    const stride = radSeg + 1;
    for (let iy = 0; iy < hSeg; iy++) {
      for (let ix = 0; ix < radSeg; ix++) {
        const a = iy * stride + ix;
        const b = a + stride;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 4. 护盾穹顶 / 冲击半球（Dome / Shield Hemisphere）
 * 底部在 y=0，v=0 在赤道底部，v=1 在穹顶顶点
 */
export function getDomeGeo({
  radius = 1.0,
  widthSeg = 18,
  heightSeg = 10,
  phiMax = Math.PI * 0.5
} = {}) {
  const key = `dome:${radius}:${widthSeg}:${heightSeg}:${phiMax.toFixed(3)}`;
  return cached(key, () => {
    const g = new THREE.SphereGeometry(radius, widthSeg, heightSeg, 0, Math.PI * 2, 0, phiMax);
    return g;
  });
}

/**
 * 5. 冲击锥 / 破风刺芒（Shock Cone）
 * 沿 +Z 朝前（或旋转竖直使用），尖端在 +Z=length，底部开口在 z=0
 */
export function getConeShockGeo({
  radius = 0.65,
  length = 1.8,
  radSeg = 12,
  hSeg = 4
} = {}) {
  const key = `cone:${radius}:${length}:${radSeg}:${hSeg}`;
  return cached(key, () => {
    const pos = [], uvs = [], idx = [];
    for (let iy = 0; iy <= hSeg; iy++) {
      const v = iy / hSeg; // 0 尾部开口 -> 1 尖端
      const z = v * length;
      const r = radius * Math.pow(1 - v, 0.8);
      for (let ix = 0; ix <= radSeg; ix++) {
        const u = ix / radSeg;
        const a = u * Math.PI * 2;
        pos.push(Math.cos(a) * r, Math.sin(a) * r, z);
        uvs.push(u * 2.0, v);
      }
    }
    const stride = radSeg + 1;
    for (let iy = 0; iy < hSeg; iy++) {
      for (let ix = 0; ix < radSeg; ix++) {
        const a = iy * stride + ix;
        const b = a + stride;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 6. 贴地法阵平面（Ground Rune Disc，平贴 XZ 平面，法线朝 +Y）
 * 标准 0..1 正方形 UV，可直接贴 Google Flow 生成的八卦法阵贴图或程序化符文 Shader
 */
export function getRuneDiscGeo(radius = 1.0) {
  const key = `disc:${radius}`;
  return cached(key, () => {
    const g = new THREE.PlaneGeometry(radius * 2, radius * 2, 1, 1);
    g.rotateX(-Math.PI / 2);
    return g;
  });
}

/**
 * 7. 朝向相机/立体广告牌单面（Flipbook Quad）
 * bottomPivot=true 时底边中点在 y=0（适合地面爆炸、落雷爆点）
 */
export function getQuadGeo(size = 1.0, bottomPivot = false) {
  const key = `quad:${size}:${bottomPivot ? 1 : 0}`;
  return cached(key, () => {
    const g = new THREE.PlaneGeometry(size, size, 1, 1);
    if (bottomPivot) g.translate(0, size * 0.5, 0);
    return g;
  });
}

/**
 * 8. 精致低模修仙飞剑（菱形剑锋 + 剑脊 + 飞翼剑格 + 剑柄）
 * 剑尖沿 +Z 指向飞行方向，供御剑术与万剑归宗使用
 */
export function getSwordBladeGeo() {
  return cached("sword-blade-v1", () => {
    // 剑身（前尖后宽，带菱形截面，在像素化管线下极有剑光锐感）
    const p = [
      // 剑尖(0)
      0, 0, 0.72,
      // 剑身前段四棱(1..4)
      0.085, 0, 0.42,
      0, 0.042, 0.42,
      -0.085, 0, 0.42,
      0, -0.042, 0.42,
      // 剑根四棱(5..8)
      0.11, 0, -0.34,
      0, 0.052, -0.34,
      -0.11, 0, -0.34,
      0, -0.052, -0.34,
      // 剑格两翼(9..14)
      0.28, 0.03, -0.34,
      -0.28, 0.03, -0.34,
      0, 0.05, -0.26,
      0, -0.05, -0.26,
      0, 0.04, -0.42,
      0, -0.04, -0.42,
      // 剑柄尾端(15)
      0, 0, -0.66
    ];
    const idx = [
      // 剑尖四面
      0, 2, 1,  0, 3, 2,  0, 4, 3,  0, 1, 4,
      // 剑身四面
      1, 2, 6, 1, 6, 5,
      2, 3, 7, 2, 7, 6,
      3, 4, 8, 3, 8, 7,
      4, 1, 5, 4, 5, 8,
      // 剑格翼片
      9, 11, 13,  9, 13, 12,  9, 12, 14,  9, 14, 11,
      10, 13, 11, 10, 12, 13, 10, 14, 12, 10, 11, 14,
      // 剑柄锥尾
      15, 13, 5,  15, 5, 14,  15, 14, 7,  15, 7, 13
    ];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 9. 3D 锯齿天雷主干 + 分叉雷枝网格（十字交叉双丝带，任意角度看均饱满不扁平）
 * 不进缓存：每次劈落生成独一无二的随机雷形，销毁时由 Fx 回收 dispose()
 */
export function createLightningBoltGeo({
  height = 9.5,
  segments = 13,
  jitter = 0.58,
  widthTop = 0.34,
  widthBottom = 0.16,
  branches = 3
} = {}) {
  const pos = [], uvs = [], idx = [];
  let vCursor = 0;

  function addCrossRibbon(pts, wStart, wEnd, vStart, vEnd) {
    const n = pts.length;
    // 沿 X 轴和 Z 轴各铺一条互相垂直的带状面片，正交视角下立面感极强
    const axes = [
      [1, 0, 0],
      [0, 0, 1]
    ];
    for (const [ax, ay, az] of axes) {
      const base = vCursor;
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1);
        const w = THREE.MathUtils.lerp(wStart, wEnd, k) * 0.5;
        const pt = pts[i];
        const vv = THREE.MathUtils.lerp(vStart, vEnd, k);
        pos.push(pt.x - ax * w, pt.y - ay * w, pt.z - az * w);
        uvs.push(0, vv);
        pos.push(pt.x + ax * w, pt.y + ay * w, pt.z + az * w);
        uvs.push(1, vv);
        vCursor += 2;
        if (i < n - 1) {
          const b = base + i * 2;
          idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
        }
      }
    }
  }

  // 主干：从天顶 (0, height, 0) 劈到落点 (0, 0, 0)
  const mainPts = [];
  for (let i = 0; i <= segments; i++) {
    const k = i / segments; // 0 顶部 -> 1 地面
    const env = Math.sin(k * Math.PI); // 顶底两端锁死原点，中间锯齿抖动
    const j = jitter * env;
    mainPts.push(new THREE.Vector3(
      (Math.random() - 0.5) * 2 * j,
      height * (1 - k),
      (Math.random() - 0.5) * 2 * j
    ));
  }
  addCrossRibbon(mainPts, widthTop, widthBottom, 0, 1);

  // 随机分叉雷枝
  for (let b = 0; b < branches; b++) {
    const startIdx = 2 + Math.floor(Math.random() * Math.max(1, segments - 5));
    const origin = mainPts[startIdx];
    const ang = Math.random() * Math.PI * 2;
    const len = 1.6 + Math.random() * 2.2;
    const bSeg = 5;
    const bPts = [origin.clone()];
    for (let i = 1; i <= bSeg; i++) {
      const k = i / bSeg;
      bPts.push(new THREE.Vector3(
        origin.x + Math.cos(ang) * len * k + (Math.random() - 0.5) * 0.32,
        Math.max(0.08, origin.y - len * 0.85 * k),
        origin.z + Math.sin(ang) * len * k + (Math.random() - 0.5) * 0.32
      ));
    }
    const vStart = startIdx / segments;
    addCrossRibbon(bPts, widthBottom * 0.9, 0.03, vStart, Math.min(1, vStart + 0.35));
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 10. 渡劫高空压顶劫云涡环（倒扣碗状立体云环，悬停于渡劫者头顶上方旋转涌动）
 */
export function getTribulationCloudGeo({
  innerR = 0.85,
  outerR = 4.5,
  height = 1.45,
  radSeg = 22,
  ringSeg = 5
} = {}) {
  const key = `tcloud:${innerR}:${outerR}:${height}:${radSeg}:${ringSeg}`;
  return cached(key, () => {
    const pos = [], uvs = [], idx = [];
    for (let ir = 0; ir <= ringSeg; ir++) {
      const v = ir / ringSeg; // 0 内漩涡眼 -> 1 外云边
      const r = THREE.MathUtils.lerp(innerR, outerR, v);
      // 呈倒扣压顶弧面，内缘略下沉形成黑云压城气势
      const y = Math.sin(v * Math.PI) * height * 0.75 - (1 - v) * 0.45;
      for (let ix = 0; ix <= radSeg; ix++) {
        const u = ix / radSeg;
        const a = u * Math.PI * 2 + v * 0.85;
        pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
        uvs.push(u * 3.0, v);
      }
    }
    const stride = radSeg + 1;
    for (let ir = 0; ir < ringSeg; ir++) {
      for (let ix = 0; ix < radSeg; ix++) {
        const a = ir * stride + ix;
        const b = a + stride;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 11. 火焰球 / 灵球低模多面体核心（供赤焰幼狐火球与元素飞弹使用）
 */
export function getOrbGeo(radius = 0.22) {
  const key = `orb:${radius}`;
  return cached(key, () => new THREE.IcosahedronGeometry(radius, 1));
}

/**
 * 12. 剑修直刺 / 铁山靠 3D 立体螺旋破空剑罡锥（前尖后阔 + 双股螺旋气带）
 * 锥尖沿 +Z 延伸，原点在锥底，配合 FlowScroll 或 additive 材质旋转极具穿刺张力
 */
export function getSpiralConeGeo({
  length = 2.6,
  rBase = 0.52,
  rTip = 0.02,
  turns = 2.2,
  radSeg = 18,
  lenSeg = 14
} = {}) {
  const key = `scone:${length}:${rBase}:${rTip}:${turns}:${radSeg}:${lenSeg}`;
  return cached(key, () => {
    const pos = [], uvs = [], idx = [];
    for (let il = 0; il <= lenSeg; il++) {
      const v = il / lenSeg; // 0 尾底 -> 1 锥尖
      const z = v * length;
      const baseR = THREE.MathUtils.lerp(rBase, rTip, Math.pow(v, 0.85));
      for (let ir = 0; ir <= radSeg; ir++) {
        const u = ir / radSeg;
        const a = u * Math.PI * 2 + v * turns * Math.PI * 2;
        // 双股螺旋凸脊让轮廓呈现凌厉气旋螺纹
        const ridge = 1.0 + 0.18 * Math.sin(u * Math.PI * 4) * Math.sin(v * Math.PI);
        const r = baseR * ridge;
        pos.push(Math.cos(a) * r, Math.sin(a) * r, z);
        uvs.push(u * 2.0, v);
      }
    }
    const stride = radSeg + 1;
    for (let il = 0; il < lenSeg; il++) {
      for (let ir = 0; ir < radSeg; ir++) {
        const a = il * stride + ir;
        const b = a + stride;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 13. 3D 立体新月剑芒 / 断岳刀罡网格（弯月弧刃向前 +Z 突出，带立体上下刃脊与锐利月尖）
 */
export function getCrescentWaveGeo({
  radius = 1.25,
  width = 0.56,
  thickness = 0.16,
  arc = Math.PI * 0.92,
  seg = 16
} = {}) {
  const key = `crescent:${radius}:${width}:${thickness}:${arc.toFixed(2)}:${seg}`;
  return cached(key, () => {
    const pos = [], uvs = [], idx = [];
    // 每个弧段 4 顶点：外锋(0)、上脊(1)、内尾(2)、下脊(3)，构成闭合棱形新月截面
    for (let i = 0; i <= seg; i++) {
      const u = i / seg;
      const env = Math.sin(u * Math.PI); // 两端月尖锐利收敛为 0
      const ang = (u - 0.5) * arc;
      const sx = Math.sin(ang), cz = Math.cos(ang);
      const rOut = radius;
      const rMid = radius - width * 0.34 * env;
      const rIn = radius - width * env;
      const h = thickness * 0.5 * Math.pow(env, 0.75);
      // 0: 外月锋
      pos.push(sx * rOut, 0, cz * rOut - radius * 0.65); uvs.push(u, 1);
      // 1: 上刃脊
      pos.push(sx * rMid, h, cz * rMid - radius * 0.65); uvs.push(u, 0.55);
      // 2: 内月尾
      pos.push(sx * rIn, 0, cz * rIn - radius * 0.65); uvs.push(u, 0);
      // 3: 下刃脊
      pos.push(sx * rMid, -h, cz * rMid - radius * 0.65); uvs.push(u, 0.55);
    }
    for (let i = 0; i < seg; i++) {
      const a = i * 4, b = (i + 1) * 4;
      // 上外斜刃、上内斜背、下内斜背、下外斜刃
      idx.push(a + 0, a + 1, b + 0, b + 0, a + 1, b + 1);
      idx.push(a + 1, a + 2, b + 1, b + 1, a + 2, b + 2);
      idx.push(a + 2, a + 3, b + 2, b + 2, a + 3, b + 3);
      idx.push(a + 3, a + 0, b + 3, b + 3, a + 0, b + 0);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 14. 立体八棱天象阵框（法修天降阵盘 / 万剑剑印 / 寒霜剑阵外框）
 */
export function getBaguaFrameGeo(radius = 1.6) {
  const key = `bagua-frame:${radius}`;
  return cached(key, () => {
    const pos = [], idx = [];
    const n = 8, rOut = radius, rIn = radius * 0.84, h = 0.08;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2 + Math.PI / 8;
      const a1 = ((i + 1) / n) * Math.PI * 2 + Math.PI / 8;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const b = pos.length / 3;
      // 八边外环带（顶面+外立面）
      pos.push(
        c0 * rOut, h, s0 * rOut,
        c1 * rOut, h, s1 * rOut,
        c1 * rIn, h, s1 * rIn,
        c0 * rIn, h, s0 * rIn,
        c0 * rOut, -h, s0 * rOut,
        c1 * rOut, -h, s1 * rOut
      );
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      idx.push(b, b + 4, b + 5, b, b + 5, b + 1);
      // 对角八卦星芒连线（每隔一角斜连构成内嵌八芒星）
      const a2 = ((i + 3) / n) * Math.PI * 2 + Math.PI / 8;
      const dx = Math.cos(a2) * rIn - c0 * rIn, dz = Math.sin(a2) * rIn - s0 * rIn;
      const len = Math.hypot(dx, dz) || 1, nx = -dz / len * 0.032, nz = dx / len * 0.032;
      const s = pos.length / 3;
      pos.push(
        c0 * rIn + nx, 0.02, s0 * rIn + nz,
        c0 * rIn - nx, 0.02, s0 * rIn - nz,
        Math.cos(a2) * rIn - nx, 0.02, Math.sin(a2) * rIn - nz,
        Math.cos(a2) * rIn + nx, 0.02, Math.sin(a2) * rIn + nz
      );
      idx.push(s, s + 1, s + 2, s, s + 2, s + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 15. 多层立体冰凌尖刺簇（玄冰寒岚 / 寒霜剑阵冰柱）
 */
export function getIceSpikeClusterGeo(scale = 1.0) {
  const key = `icespikes:${scale}`;
  return cached(key, () => {
    const pos = [], idx = [];
    const specs = [
      // [ox, oz, r, h, tiltX, tiltZ]
      [0, 0, 0.24, 1.55, 0.04, -0.04],
      [0.32, 0.16, 0.17, 1.08, 0.26, -0.34],
      [-0.3, 0.22, 0.16, 1.02, 0.3, 0.28],
      [0.14, -0.34, 0.17, 1.12, -0.34, -0.18],
      [-0.28, -0.24, 0.15, 0.92, -0.28, 0.32],
      [0.48, -0.16, 0.12, 0.72, -0.18, -0.46],
      [-0.46, -0.02, 0.12, 0.68, 0.08, 0.48]
    ];
    for (const [ox, oz, r0, h0, tx, tz] of specs) {
      const r = r0 * scale, h = h0 * scale, cx = ox * scale, cz = oz * scale;
      const segs = 6, base = pos.length / 3;
      const tipX = cx + Math.sin(tz) * h * 0.55, tipZ = cz + Math.sin(tx) * h * 0.55;
      // 尖顶
      pos.push(tipX, h, tipZ);
      // 底部六棱
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        pos.push(cx + Math.cos(a) * r, -0.04, cz + Math.sin(a) * r);
      }
      // 中部隆起六棱（增强冰晶切面反光）
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2 + 0.18;
        const rm = r * 0.68;
        pos.push(cx + (tipX - cx) * 0.38 + Math.cos(a) * rm, h * 0.42, cz + (tipZ - cz) * 0.38 + Math.sin(a) * rm);
      }
      for (let i = 0; i < segs; i++) {
        const ni = (i + 1) % segs;
        const b0 = base + 1 + i, b1 = base + 1 + ni;
        const m0 = base + 1 + segs + i, m1 = base + 1 + segs + ni;
        idx.push(base, m1, m0);
        idx.push(m0, m1, b1, m0, b1, b0);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 16. 立体火焰莲花瓣环（三昧真火环 / 斩仙剑莲绽放）
 */
export function getLotusRingGeo({ petals = 8, innerR = 0.45, outerR = 1.65, height = 0.85 } = {}) {
  const key = `lotus:${petals}:${innerR}:${outerR}:${height}`;
  return cached(key, () => {
    const pos = [], uvs = [], idx = [];
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const px = -sa, pz = ca;
      const halfW = (Math.PI * innerR / petals) * 1.15;
      const midR = (innerR + outerR) * 0.56;
      const b = pos.length / 3;
      // 莲瓣 5 点：底心、左翼、右翼、拱腹脊、花瓣翘尖
      pos.push(
        ca * innerR, 0.04, sa * innerR,
        ca * midR - px * halfW, height * 0.36, sa * midR - pz * halfW,
        ca * midR + px * halfW, height * 0.36, sa * midR + pz * halfW,
        ca * midR, height * 0.52, sa * midR,
        ca * outerR, height, sa * outerR
      );
      uvs.push(0.5, 0, 0, 0.5, 1, 0.5, 0.5, 0.55, 0.5, 1);
      idx.push(b + 0, b + 1, b + 3, b + 0, b + 3, b + 2, b + 1, b + 4, b + 3, b + 3, b + 4, b + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * 17. 低模崩裂岩块（崩山裂地拳 / 断岳重劈飞溅碎石）
 */
export function getRockChunkGeo() {
  return cached("rock-chunk-v1", () => {
    const g = new THREE.DodecahedronGeometry(0.18, 0);
    g.scale(1.15, 0.78, 0.92);
    return g;
  });
}

