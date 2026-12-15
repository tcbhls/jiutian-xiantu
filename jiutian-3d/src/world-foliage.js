// 开放世界非交互地被与大气氛围：全图 1 次 DrawCall（InstancedMesh），草簇、野花/彼岸花/芦苇穗与飘浮微粒同批渲染。
// 直接挂在地图组下，随两张地图缓存淘汰一并安全释放，不占用战斗特效池或碰撞池。
import { THREE, LAYER_FX } from "./gfx.js";
import { curMap } from "./world.js";

const PREF = "jt3d.terrain.quality", MAX = 1200, LOW = 400;
const QUALITY_MAP = { high: MAX, low: LOW, off: 0 };

// 9 张开放世界地图独立地貌方案：
// { roots 根色, tips 尖色, gust 风浪高光色, flower 花穗色, spark 飘浮微粒色,
//   mist 远景雾浓度, mistHex 地貌雾色, mistMix 雾色融合度,
//   height 株高, speed 风速, wx/wz 斜向风向, sand 贴地卷沙模式(0/1), flowerRate 展花比例, glowNight 夜光强度 }
const SCENERY = {
  town:     { roots: 0x3a6d40, tips: 0x90c668, gust: 0xcbe88e, flower: 0xffe48f, spark: 0xe6ffaa, mist: 0.036, mistHex: 0xc4dec4, mistMix: 0.34, height: 0.31, speed: 0.62, wx: 0.78, wz: 0.62, sand: 0, flowerRate: 0.14, glowNight: 0.35 },
  sect:     { roots: 0x2c6043, tips: 0x74b878, gust: 0xb6e4a8, flower: 0x9ef0b2, spark: 0x8de098, mist: 0.044, mistHex: 0xafd4cc, mistMix: 0.42, height: 0.35, speed: 0.72, wx: 0.84, wz: 0.54, sand: 0, flowerRate: 0.16, glowNight: 0.25 },
  sea:      { roots: 0x266f73, tips: 0x88c79a, gust: 0xc2edd2, flower: 0xdff2e6, spark: 0xaef6ff, mist: 0.052, mistHex: 0xa4d0df, mistMix: 0.44, height: 0.46, speed: 0.96, wx: 0.92, wz: 0.39, sand: 0, flowerRate: 0.22, glowNight: 0.42 },
  penglai:  { roots: 0x1d6c78, tips: 0x62d6c4, gust: 0x9ef8f0, flower: 0x68f6ff, spark: 0x7af8ff, mist: 0.058, mistHex: 0x7bc5d8, mistMix: 0.48, height: 0.48, speed: 0.92, wx: 0.86, wz: 0.51, sand: 0, flowerRate: 0.24, glowNight: 0.85 },
  tianji:   { roots: 0x2e5e78, tips: 0x7abde0, gust: 0xbce6ff, flower: 0xffe69c, spark: 0xfff0aa, mist: 0.050, mistHex: 0x8ca4d8, mistMix: 0.45, height: 0.32, speed: 0.74, wx: 0.72, wz: 0.69, sand: 0, flowerRate: 0.20, glowNight: 0.92 },
  abode:    { roots: 0x33706a, tips: 0x88d4be, gust: 0xc8fae2, flower: 0xe6b8ff, spark: 0xffefa8, mist: 0.048, mistHex: 0xb2d2e8, mistMix: 0.42, height: 0.31, speed: 0.66, wx: 0.74, wz: 0.67, sand: 0, flowerRate: 0.22, glowNight: 0.78 },
  tiangong: { roots: 0x4b2824, tips: 0x9c4832, gust: 0xd97448, flower: 0xff8a3c, spark: 0xffaa4c, mist: 0.045, mistHex: 0x7e4a3a, mistMix: 0.44, height: 0.29, speed: 1.18, wx: 0.68, wz: 0.73, sand: 0, flowerRate: 0.18, glowNight: 0.95 },
  moyuan:   { roots: 0x42182e, tips: 0x94243a, gust: 0xdc4054, flower: 0xff3b58, spark: 0xff744c, mist: 0.052, mistHex: 0x4e1a28, mistMix: 0.52, height: 0.40, speed: 1.32, wx: 0.64, wz: 0.77, sand: 0, flowerRate: 0.36, glowNight: 1.00 },
  huangsha: { roots: 0x8a6440, tips: 0xd4a65e, gust: 0xf4cf86, flower: 0xe8be78, spark: 0xffd596, mist: 0.054, mistHex: 0xc8a270, mistMix: 0.48, height: 0.28, speed: 1.72, wx: 0.95, wz: 0.31, sand: 1, flowerRate: 0.14, glowNight: 0.20 }
};

const vertexShader = `
  uniform float t, speed, sand, flowerRate, glowNight;
  uniform vec2 windDir;
  uniform vec3 roots, tips, gustCol, flowerCol, sparkCol, dayLight;
  uniform vec2 actors[8];
  attribute float part;
  varying vec3 paint;
  void main() {
    vec3 base = instanceMatrix[3].xyz;
    float n1 = fract(sin(dot(base.xz, vec2(12.9898, 78.233))) * 43758.5453);
    float n2 = fract(dot(base.xz, vec2(.651, .934)));
    vec3 v = (instanceMatrix * vec4(position, 1.)).xyz;
    float wave = t * speed;
    float proj = dot(base.xz, windDir);
    // 宏观斜向风浪 + 微观高频颤动
    float gust = 0.5 + 0.5 * sin(proj * 0.34 - wave * 1.65);
    float fine = 0.095 * sin(wave * 2.5 + proj * 0.75 + n1 * 6.28) + 0.042 * sin(wave * 4.4 + proj * 1.45 + n2 * 6.28);

    if (part < 1.5) {
      float h = clamp(position.y, 0.0, 1.25);
      float flex = h * h;
      float swayAmt = (0.08 + gust * 0.16) + fine;
      vec2 bend = windDir * swayAmt;
      float crush = 0.0;
      for (int i = 0; i < 8; i++) {
        vec2 away = base.xz - actors[i];
        float d2 = dot(away, away);
        if (d2 < 0.96) {
          float nearFoot = 1.0 - smoothstep(0.02, 0.96, d2);
          float invD = inversesqrt(max(d2, 0.015));
          bend += away * invD * (0.48 * nearFoot);
          crush = max(crush, nearFoot);
        }
      }
      v.xz += bend * flex;
      v.y -= crush * 0.16 * flex;

      // 像素三阶风浪配色：根部沉稳、草尖受风浪高光提亮，并随昼夜光色同步
      float grad = clamp(position.y * 0.88, 0.0, 1.0);
      vec3 tipShade = mix(tips, gustCol, gust * 0.42);
      vec3 baseCol = mix(roots, tipShade, grad) * (0.78 + n2 * 0.30);
      if (part > 0.5) {
        if (n1 > flowerRate) { gl_Position = vec4(2., 2., 2., 1.); return; }
        vec3 litFlower = flowerCol * (0.86 + 0.24 * gust);
        paint = mix(litFlower * dayLight, litFlower, glowNight * 0.55);
      } else {
        // 像素卡通阶梯微调，让草浪块面更有国风像素质感
        paint = baseCol * dayLight;
      }
    } else {
      // 同批次飘浮氛围微粒（竹叶/海莹/星尘/余烬/卷沙）
      if (n1 > 0.085) { gl_Position = vec4(2., 2., 2., 1.); return; }
      float k = fract(wave * 0.28 + n2 * 17.3);
      float drift = (k - 0.5) * mix(0.95, 3.6, sand);
      v.x += windDir.x * drift + sin(proj + wave * 1.4 + n1 * 6.0) * 0.28;
      v.z += windDir.y * drift + cos(proj + wave * 1.9 + n2 * 6.0) * 0.22;
      v.y += 0.16 + k * mix(1.75, 0.34, sand) + sin(k * 6.283 + n1 * 6.0) * 0.08;
      float pulse = 0.68 + 0.45 * sin(k * 3.14159);
      paint = mix(sparkCol * dayLight, sparkCol, 0.45 + glowNight * 0.55) * pulse;
    }
    gl_Position = projectionMatrix * modelViewMatrix * vec4(v, 1.);
  }
`;

const fragmentShader = `
  varying vec3 paint;
  void main() {
    gl_FragColor = vec4(paint, 1.);
  }
`;

/** 构造弧弯五叶像素草簇 + 双瓣花穗 + 菱形微粒的组合几何（单实例仅 16 个三角形，1 DrawCall 极轻开销） */
function clump() {
  const g = new THREE.BufferGeometry(), positions = [], parts = [];
  const tri = (p, ...v) => { positions.push(...v); parts.push(p, p, p); };
  // 2 段式弧弯草叶工具：底段梯形（2 三角）+ 顶段锐尖（1 三角），弯曲时呈自然弧度
  const blade = (ox, oz, yaw, w, h, lean) => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const lx = -c * w, lz = -s * w, rx = c * w, rz = s * w;
    const mx = ox - s * lean * 0.38, mz = oz + c * lean * 0.38, mh = h * 0.52;
    const tx = ox - s * lean, tz = oz + c * lean;
    const w2 = w * 0.56;
    const mlx = mx - c * w2, mlz = mz - s * w2, mrx = mx + c * w2, mrz = mz + s * w2;
    tri(0, ox + lx, 0, oz + lz, ox + rx, 0, oz + rz, mrx, mh, mrz);
    tri(0, ox + lx, 0, oz + lz, mrx, mh, mrz, mlx, mh, mlz);
    tri(0, mlx, mh, mlz, mrx, mh, mrz, tx, h, tz);
  };
  // 五片错落角度的国风草叶（中主叶 + 左右展叶 + 前后衬叶）
  blade(0.0, 0.02, 0.15, 0.095, 1.04, 0.14);
  blade(-0.12, 0.0, 0.65, 0.085, 0.82, 0.34);
  blade(0.12, -0.02, -0.58, 0.085, 0.78, 0.32);
  blade(-0.04, -0.10, 2.25, 0.08, 0.74, 0.28);
  blade(0.05, 0.11, -2.15, 0.075, 0.68, 0.26);
  // 双瓣交叉花穗/彼岸花冠/芦苇穗（part = 1）
  tri(1, -0.13, 0.88, 0.04, 0.13, 0.88, 0.04, 0.0, 1.18, 0.06);
  tri(1, 0.0, 0.88, -0.11, 0.0, 0.88, 0.15, 0.02, 1.16, 0.04);
  // 菱形飘浮氛围微粒（part = 2）
  tri(2, -0.09, 0.06, 0.0, 0.09, 0.06, 0.0, 0.0, 0.17, 0.0);
  tri(2, -0.09, 0.06, 0.0, 0.0, -0.04, 0.0, 0.09, 0.06, 0.0);
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("part", new THREE.Float32BufferAttribute(parts, 1));
  return g;
}

/** 按 9 张地图建筑/石板路/水域/演武台边界严格判定可生草坐标 */
function fertile(map, x, z, pad = 0.18) {
  const ax = Math.abs(x), az = Math.abs(z);
  // 避开各图主干道中轴与石板主街
  if (ax < 1.95) return false;
  switch (map.id) {
    case "town":
      if (ax < 14 && z < 14 && z > -14 && (az < 1.8 || ax < 6.2)) return false;
      break;
    case "sect":
      if (z > 9 || (ax < 8.2 && z > -22) || (x > 12 && z > -2 && z < 10)) return false;
      break;
    case "abode":
      if (az < 1.6 || Math.hypot(x, z) < 3.5 || (x < -4 && z > -5 && z < 7)) return false;
      break;
    case "sea":
      if (ax < 4.2 && z < 10 && z > -10) return false;
      break;
    case "penglai":
      if (ax < 4.9 && z < 16 && z > -17) return false;
      break;
    case "tianji":
      if (z < 16 && ax < 13 && Math.abs(z - 7) > 2.7) return false;
      break;
    case "tiangong":
      if ((az < 8 && ax < 9) || Math.abs(z + 11) < 2.6) return false;
      break;
    case "moyuan":
      if (ax < 3.4 || az < 2.1 || (z < -16 && ax < 8)) return false;
      break;
    case "huangsha":
      if (az < 2.2 && ax < 11) return false;
      break;
  }
  if (map.blocked(x, z, false)) return false;
  for (const c of map.circles) {
    const r = c.r + pad;
    if ((x - c.x) ** 2 + (z - c.z) ** 2 < r * r) return false;
  }
  for (const r of map.boxes) {
    if (x > r.x0 - pad && x < r.x1 + pad && z > r.z0 - pad && z < r.z1 + pad) return false;
  }
  return true;
}

function plant(map, cfg) {
  const actors = Array.from({ length: 8 }, () => new THREE.Vector2(500, 500));
  const uniforms = {
    t: { value: 0 },
    speed: { value: cfg.speed },
    sand: { value: cfg.sand },
    flowerRate: { value: cfg.flowerRate },
    glowNight: { value: cfg.glowNight },
    windDir: { value: new THREE.Vector2(cfg.wx, cfg.wz).normalize() },
    actors: { value: actors },
    roots: { value: new THREE.Color(cfg.roots) },
    tips: { value: new THREE.Color(cfg.tips) },
    gustCol: { value: new THREE.Color(cfg.gust) },
    flowerCol: { value: new THREE.Color(cfg.flower) },
    sparkCol: { value: new THREE.Color(cfg.spark) },
    dayLight: { value: new THREE.Vector3(1, 1, 1) }
  };
  const material = new THREE.ShaderMaterial({
    vertexShader, fragmentShader, uniforms,
    side: THREE.DoubleSide, depthWrite: false
  });
  const mesh = new THREE.InstancedMesh(clump(), material, MAX);
  // 放在 LAYER_FX 与 renderOrder=10，不写入深度缓冲，避免误触发角色遮挡透视蓝剪影
  mesh.name = "野风地被";
  mesh.layers.set(LAYER_FX);
  mesh.renderOrder = 10;

  // 独立确定性随机种子，绝不干扰战斗暴击、掉落与奇遇 RNG
  let seed = map.id.charCodeAt(0) * 131 + map.id.length * 371;
  const rnd = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  const b = map.bounds, m = new THREE.Matrix4(), scale = new THREE.Vector3();
  let count = 0;

  // 首轮以严格安全边距成簇栽种；若某图建筑极密集未满 1200 株，次轮放宽边距至 0 补齐确保高档足量
  for (const pad of [0.18, 0]) {
    for (let k = 0; k < MAX * 12 && count < MAX; k++) {
      const ax = b.x0 + 1.8 + rnd() * (b.x1 - b.x0 - 3.6);
      const az = b.z0 + 1.8 + rnd() * (b.z1 - b.z0 - 3.6);
      for (let i = 0; i < 6 && count < MAX; i++) {
        const x = ax + (rnd() - 0.5) * 1.7;
        const z = az + (rnd() - 0.5) * 1.7;
        if (!fertile(map, x, z, pad)) continue;
        const y = map.groundH(x, z);
        if (!Number.isFinite(y) || y < -0.36 || y > 5.2) continue;
        const h = cfg.height * (0.58 + rnd() * 0.78);
        const w = h * (0.95 + rnd() * 0.34);
        scale.set(w, h, w);
        m.makeRotationY(rnd() * Math.PI * 2).scale(scale).setPosition(x, y - 0.03, z);
        mesh.setMatrixAt(count++, m);
      }
    }
    if (count >= MAX) break;
  }

  mesh.frustumCulled = false;
  mesh.count = count;
  mesh.userData.beds = count;
  map.W.group.add(mesh);
  return mesh;
}

export function createFoliage(G) {
  // 仅首次启动对低内存移动端默认流畅档，其余一律尊重用户设备偏好（不写入存档 S）
  const constrained = /Android|Mobile/.test(navigator.userAgent) && (navigator.deviceMemory || 8) <= 2;
  let mode = constrained ? "low" : "high", world = null, mesh = null;
  try {
    const saved = localStorage.getItem(PREF);
    if (Object.hasOwn(QUALITY_MAP, saved)) mode = saved;
  } catch {}

  const applyDensity = () => {
    if (!mesh) return;
    const cap = QUALITY_MAP[mode];
    mesh.visible = cap > 0;
    mesh.count = Math.min(cap, mesh.userData.beds);
  };

  function quality(value) {
    if (typeof value === "string" && Object.hasOwn(QUALITY_MAP, value)) mode = value;
    else mode = value ? "high" : "low";
    applyDensity();
    try { localStorage.setItem(PREF, mode); } catch {}
    // 切换地被/流畅档时同步刷新渲染器内部像素密度，确保低配机流畅 60fps
    G.gfx?.refreshPixelDensity?.();
  }

  function update(dt) {
    const map = curMap(), cfg = SCENERY[map.id];
    if (world !== G.W) {
      world = G.W;
      mesh = cfg ? (world.grassField ||= plant(map, cfg)) : null;
      applyDensity();
    }
    const { gfx, P, foes } = G;
    if (mesh && cfg) {
      const mistScale = mode === "high" ? 1 : mode === "low" ? 0.75 : 0.55;
      gfx.setMist(cfg.mist * mistScale, cfg.mistHex, cfg.mistMix);
    } else {
      gfx.setMist(0);
    }
    if (!mesh || !mesh.visible) return;

    const u = mesh.material.uniforms;
    u.t.value = (u.t.value + dt) % 3600;
    // 同步昼夜柔和环境色温（轻微柔化防夜晚全黑看不见草浪轮廓）
    const tint = gfx.fsMat.uniforms.tint.value;
    u.dayLight.value.set(
      0.28 + tint.x * 0.72,
      0.28 + tint.y * 0.72,
      0.32 + tint.z * 0.68
    );

    const points = u.actors.value;
    for (let i = 0; i < points.length; i++) points[i].set(500, 500);
    if (!G.isPlay()) return;
    let idx = 0;
    if (!P.fly) points[idx++].set(P.x, P.z);
    // 跟随同游道侣/护卫踩草倒伏
    const comp = G.COMP?.entity?.();
    if (comp && Number.isFinite(comp.x) && idx < points.length) {
      points[idx++].set(comp.x, comp.z);
    }
    for (const f of foes) {
      if (f.dead || (f.x - P.x) ** 2 + (f.z - P.z) ** 2 > 144) continue;
      points[idx++].set(f.x, f.z);
      if (idx === points.length) break;
    }
  }

  return {
    update,
    quality,
    high: () => mode === "high",
    mode: () => mode
  };
}
