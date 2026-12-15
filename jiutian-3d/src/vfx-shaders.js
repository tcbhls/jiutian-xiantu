// 2.5D 像素风修仙特效 Shader 材质库：
// 12FPS 阶梯抽帧 + 4x4 拜耳矩阵像素消散 + UV 滚动流动 + 1D 五行调色盘一键换色 + Google Flow Flipbook 序列帧播放
import { THREE } from "./gfx.js";

/* ---------- 一、 修仙七系标准 4 阶荧光像素色板（深描暗边 → 高饱和荧光主色 → 霓虹亮晕 → 灼白核心） ---------- */
export const VFX_PALETTES = {
  sword:   [0x102e6e, 0x1ea8ff, 0x86f6ff, 0xffffff], // 青莲剑气：深钴蓝→荧光天青→冰霓虹→灼白核
  thunder: [0x2a0c6e, 0x883cff, 0xd8a6ff, 0xffffff], // 紫霄五雷：深雷紫→荧光紫电→淡紫电→灼白核
  fire:    [0x6e0e08, 0xff3b18, 0xffc232, 0xfffce0], // 三昧真火：暗绯红→炽焰荧光橙→明金黄→白金核
  wood:    [0x0e4226, 0x26d874, 0x9cffc2, 0xf6fff9], // 青灵回春：深翠→荧光碧绿→嫩青→白碧
  gold:    [0x6b3204, 0xffa018, 0xffe66b, 0xffffff], // 金丹破境：古铜→鎏金荧光→亮日金→灼白核
  ice:     [0x102c66, 0x2cb4ff, 0xb2f4ff, 0xffffff], // 玄冰寒霜：冰蓝深影→电冰青→霜白→灼白核
  abyss:   [0x1e0632, 0xb21882, 0xff3c88, 0xffe6f8], // 黑潮魔煞：暗紫→霓虹魔品红→荧光玫红→白核
  blood:   [0x420514, 0xe8143e, 0xff6284, 0xfff0f4], // 妖血猩红：暗血→猩红荧光→亮绯→白核
  cloud:   [0x110a21, 0x2a184d, 0x5c369c, 0xc9b3ff]  // 九天劫云：墨黑紫→暗雷云→紫电纹→白电光
};

const _palTexCache = new Map();
const _texCache = new Map();
const _texLoader = new THREE.TextureLoader();
// file:// 协议下禁止携带 crossOrigin="anonymous"，避免 Chromium/WebView 无 CORS 响应头直接报错
if (typeof location !== "undefined" && location.protocol === "file:") _texLoader.setCrossOrigin("");

/** 把 4 色色板生成 NearestFilter 1D DataTexture，供 Shader 一键五行换色 */
export function getPaletteTex(nameOrColors = "sword") {
  const key = Array.isArray(nameOrColors) ? nameOrColors.join(",") : String(nameOrColors);
  let tex = _palTexCache.get(key);
  if (tex) return tex;
  const arr = Array.isArray(nameOrColors) ? nameOrColors : (VFX_PALETTES[nameOrColors] || VFX_PALETTES.sword);
  const data = new Uint8Array(arr.length * 4);
  const c = new THREE.Color();
  for (let i = 0; i < arr.length; i++) {
    c.set(arr[i]);
    data[i * 4]     = Math.round(c.r * 255);
    data[i * 4 + 1] = Math.round(c.g * 255);
    data[i * 4 + 2] = Math.round(c.b * 255);
    data[i * 4 + 3] = 255;
  }
  tex = new THREE.DataTexture(data, arr.length, 1, THREE.RGBAFormat);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  _palTexCache.set(key, tex);
  return tex;
}

/** 异步加载像素贴图/序列帧图集（自动锁 NearestFilter、禁 Mipmap、带内存缓存与 1x1 占位防报错） */
export function loadPixelTex(url, { repeat = false } = {}) {
  const key = `${url}|${repeat ? 1 : 0}`;
  if (_texCache.has(key)) return _texCache.get(key);
  // 先生成 1x1 透明占位，网络加载完成前不报 WebGL 警告
  const placeholder = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, THREE.RGBAFormat);
  placeholder.minFilter = placeholder.magFilter = THREE.NearestFilter;
  placeholder.generateMipmaps = false;
  placeholder.needsUpdate = true;
  const entry = { tex: placeholder, ready: false };
  _texCache.set(key, entry);

  const inlineMap = typeof __VFX_INLINE__ !== "undefined" ? __VFX_INLINE__ : null;
  const resolvedUrl = (inlineMap && (inlineMap[url] || inlineMap["./" + url.replace(/^\.\//, "")])) || url;

  _texLoader.load(
    resolvedUrl,
    (loaded) => {
      loaded.minFilter = loaded.magFilter = THREE.NearestFilter;
      loaded.generateMipmaps = false;
      loaded.wrapS = loaded.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
      loaded.colorSpace = THREE.SRGBColorSpace;
      loaded.needsUpdate = true;
      entry.tex = loaded;
      entry.ready = true;
      if (entry.onReady) { for (const fn of entry.onReady) fn(loaded); entry.onReady = null; }
    },
    undefined,
    () => { /* 贴图未就绪时保持程序化降级回退，不崩游戏 */ }
  );
  return entry;
}

/** 给材质绑定延迟加载贴图，一旦下载完成立刻替换 uniform */
function bindAsyncTex(mat, uniformName, flagName, url, opts) {
  if (!url) return;
  const entry = loadPixelTex(url, opts);
  const apply = (t) => {
    mat.uniforms[uniformName].value = t;
    if (flagName && mat.uniforms[flagName]) mat.uniforms[flagName].value = 1.0;
  };
  if (entry.ready) apply(entry.tex);
  else {
    entry.onReady = entry.onReady || [];
    entry.onReady.push(apply);
  }
}

/* ---------- 二、 通用 GLSL 像素工艺代码段 ---------- */
const GLSL_COMMON = /* glsl */ `
  // 4x4 拜耳有序抖动矩阵：替代糊边缘半透明，呈现正宗像素化消散
  float bayer4(vec2 p) {
    vec2 c = mod(floor(p), 4.0);
    int idx = int(c.x) + int(c.y) * 4;
    if (idx == 0)  return 0.0 / 16.0;
    if (idx == 1)  return 8.0 / 16.0;
    if (idx == 2)  return 2.0 / 16.0;
    if (idx == 3)  return 10.0 / 16.0;
    if (idx == 4)  return 12.0 / 16.0;
    if (idx == 5)  return 4.0 / 16.0;
    if (idx == 6)  return 14.0 / 16.0;
    if (idx == 7)  return 6.0 / 16.0;
    if (idx == 8)  return 3.0 / 16.0;
    if (idx == 9)  return 11.0 / 16.0;
    if (idx == 10) return 1.0 / 16.0;
    if (idx == 11) return 9.0 / 16.0;
    if (idx == 12) return 15.0 / 16.0;
    if (idx == 13) return 7.0 / 16.0;
    if (idx == 14) return 13.0 / 16.0;
    return 5.0 / 16.0;
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  // 值噪声（用于像素流体、剑气能量纹、雷电扰动）
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm2(vec2 p) {
    return vnoise(p) * 0.65 + vnoise(p * 2.13 + 7.1) * 0.35;
  }

  // 12FPS 阶梯抽帧时间
  float steppedTime(float t, float fps) {
    return fps > 0.5 ? floor(t * fps) / fps : t;
  }

  // 把连续亮度按元气骑士像素 4 阶色带切片：外缘清晰高饱和彩边，内芯果断打灼白高光
  vec3 samplePalette(sampler2D pal, float v) {
    float c = clamp(v, 0.0, 1.0);
    float idx = c < 0.24 ? 0.125 : (c < 0.56 ? 0.375 : (c < 0.80 ? 0.625 : 0.875));
    return texture2D(pal, vec2(idx, 0.5)).rgb;
  }
`;

const BASE_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewDir;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalV = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

/* ---------- 三、 五大修仙 2.5D 像素特效 Shader 工厂 ---------- */

/**
 * 1. UV 滚动流动 + 像素噪波 + Bayer 像素消散 + 五行换色材质
 * 适用于：剑气弧面（Slash）、灵力/天雷光柱（Pillar）、拧转气旋（Vortex）、破风锥（Cone）
 */
export function createFlowScrollMat({
  palette = "sword",
  scroll = [0.0, -2.4],
  scale = [4.0, 3.0],
  fps = 12,
  pixelGrid = 32,
  edgeFadeU = 0.12,
  edgeFadeV = 0.22,
  boost = 1.05,
  additive = false,
  doubleSide = true,
  maskUrl = null,
  flipMaskV = false
} = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 }, // 0..1 生命周期（末尾自动 Bayer 像素消散）
      uDissolve: { value: 0 }, // 显式消散度 0..1
      uAlpha: { value: 1.0 },
      uPalette: { value: getPaletteTex(palette) },
      uScroll: { value: new THREE.Vector2(scroll[0], scroll[1]) },
      uScale: { value: new THREE.Vector2(scale[0], scale[1]) },
      uFps: { value: fps },
      uGrid: { value: pixelGrid },
      uEdgeFade: { value: new THREE.Vector2(edgeFadeU, edgeFadeV) },
      uBoost: { value: boost },
      uMask: { value: getPaletteTex(palette) },
      uHasMask: { value: 0.0 },
      uFlipV: { value: flipMaskV ? 1.0 : 0.0 }
    },
    vertexShader: BASE_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime, uProgress, uDissolve, uAlpha, uFps, uGrid, uBoost, uHasMask, uFlipV;
      uniform vec2 uScroll, uScale, uEdgeFade;
      uniform sampler2D uPalette, uMask;
      varying vec2 vUv;
      ${GLSL_COMMON}
      void main() {
        float t = steppedTime(uTime, uFps);
        vec2 puv = floor(vUv * uGrid) / uGrid;
        vec2 suv = puv * uScale + uScroll * t;
        float n = fbm2(suv);
        float fu = uEdgeFade.x > 0.001 ? smoothstep(0.0, uEdgeFade.x, vUv.x) * smoothstep(1.0, 1.0 - uEdgeFade.x, vUv.x) : 1.0;
        float fv = uEdgeFade.y > 0.001 ? smoothstep(0.0, uEdgeFade.y, vUv.y) * smoothstep(1.0, 1.0 - uEdgeFade.y, vUv.y) : 1.0;
        float energy = 0.0;
        if (uHasMask > 0.5) {
          // 加载 Google Flow 国风水墨剑气遮罩时，以手绘泼墨锐锋为主体，只在 U 轴滚动流动
          float mv = uFlipV > 0.5 ? (1.0 - vUv.y) : vUv.y;
          vec2 muv = vec2(fract(vUv.x + uScroll.x * t * 0.22), clamp(mv, 0.01, 0.99));
          vec4 ms = texture2D(uMask, muv);
          float mVal = max(ms.r, ms.g) * ms.a;
          energy = mVal * fu * (0.85 + 0.35 * n) * 1.18;
        } else {
          energy = n * fu * fv * 1.28;
        }
        // 尾部渐进消散
        float dis = max(uDissolve, smoothstep(0.55, 1.0, uProgress));
        float cutoff = uHasMask > 0.5 ? (0.14 + dis * 0.88) : (0.24 + dis * 0.82);
        if (energy < cutoff) discard;
        // 边缘像素拜耳抖动过渡；手绘水墨高光主锋保持实心利落
        float band = clamp((energy - cutoff) / 0.24, 0.0, 1.0);
        if (band * uAlpha < bayer4(gl_FragCoord.xy)) discard;
        vec3 col = samplePalette(uPalette, clamp((energy - cutoff) * 1.38 + 0.16, 0.0, 1.0)) * uBoost;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide
  });
  if (maskUrl) bindAsyncTex(mat, "uMask", "uHasMask", maskUrl, { repeat: true });
  return mat;
}

/**
 * 2. 贴地修仙法阵材质（支持 Google Flow 生成的八卦/雷阵透明贴图；未加载时自动跑程序化八卦星芒阵）
 * 支持双圈旋转、蓄力收缩波、12FPS 抽帧与一键五行换色
 */
export function createRuneCircleMat({
  palette = "thunder",
  texUrl = null,
  rotSpeed = 1.6,
  fps = 12,
  pixelGrid = 64,
  boost = 1.05,
  additive = false
} = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 }, // 0..1 蓄力/生效进度
      uAlpha: { value: 1.0 },
      uRotSpeed: { value: rotSpeed },
      uFps: { value: fps },
      uGrid: { value: pixelGrid },
      uBoost: { value: boost },
      uPalette: { value: getPaletteTex(palette) },
      uTex: { value: getPaletteTex(palette) },
      uHasTex: { value: 0.0 }
    },
    vertexShader: BASE_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime, uProgress, uAlpha, uRotSpeed, uFps, uGrid, uBoost, uHasTex;
      uniform sampler2D uPalette, uTex;
      varying vec2 vUv;
      ${GLSL_COMMON}

      vec2 rot2(vec2 p, float a) {
        float c = cos(a), s = sin(a);
        return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
      }

      // 贴图未就绪时的程序化像素八卦/雷纹法阵回退
      float proceduralRune(vec2 p, float t) {
        float r = length(p);
        if (r > 0.98) return 0.0;
        float a = atan(p.y, p.x);
        float outerRing = step(0.84, r) * step(r, 0.94);
        float innerRing = step(0.56, r) * step(r, 0.63);
        float coreRing  = step(0.18, r) * step(r, 0.24);
        // 八卦分段缺口 + 符文块
        float seg8 = step(0.16, abs(sin(a * 4.0)));
        float runeBand = step(0.66, r) * step(r, 0.81) * step(0.52, hash21(vec2(floor((a + 3.1416) * 6.0), floor(r * 18.0))));
        // 内圈八芒星线
        vec2 rp = rot2(p, -t * 0.6);
        float sq1 = max(abs(rp.x), abs(rp.y));
        vec2 rp2 = rot2(rp, 0.785398);
        float sq2 = max(abs(rp2.x), abs(rp2.y));
        float star = (step(0.36, sq1) * step(sq1, 0.41) + step(0.36, sq2) * step(sq2, 0.41)) * step(r, 0.60);
        return clamp((outerRing * seg8 + innerRing + coreRing + runeBand * 0.85 + star * 0.9), 0.0, 1.0);
      }

      void main() {
        float t = steppedTime(uTime, uFps);
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        // 主法阵旋转 + 像素对齐采样（有贴图时直接使用原生 128px 锐利像素纹理，不做二次网格降采样）
        vec2 rp = rot2(p, t * uRotSpeed);
        vec2 ruv = rp * 0.5 + 0.5;
        vec2 quv = uHasTex > 0.5 ? ruv : (floor(ruv * uGrid) + 0.5) / uGrid;

        float val = 0.0;
        if (uHasTex > 0.5) {
          vec4 tx = texture2D(uTex, quv);
          float lum = max(max(tx.r, tx.g), tx.b);
          val = lum * tx.a;
        } else {
          val = proceduralRune(rp, t);
        }

        // 蓄力收缩光环（随 uProgress 从外向内收敛，爆发瞬间全阵亮爆）
        float pulseR = mix(0.95, 0.12, clamp(uProgress, 0.0, 1.0));
        float pulse = step(abs(r - pulseR), 0.045);
        // 底层淡淡的深色法阵灵气晕（靠拜耳点阵表达）
        float aura = smoothstep(0.96, 0.25, r) * 0.24;
        float energy = max(max(val, pulse), aura);

        // 末段淡出时用拜耳矩阵像素消散；常亮期八卦符文实线(val>0.42)直接实心锐利显示，绝不被抖动打散
        float fadeOut = 1.0 - smoothstep(0.76, 1.0, uProgress) * 0.92;
        if (energy < 0.14) discard;
        bool solidLine = (val > 0.42 || pulse > 0.5) && fadeOut > 0.92;
        if (!solidLine && energy * uAlpha * fadeOut < bayer4(gl_FragCoord.xy)) discard;

        // 区分外框符文（高饱和电紫/青莲主色）、太极高亮与收缩光圈（纯白核心）
        float tone = pulse > 0.5 ? 0.95 : (val > 0.42 ? (0.48 + val * 0.42 + smoothstep(0.75, 1.0, uProgress) * 0.15) : 0.16);
        vec3 col = samplePalette(uPalette, clamp(tone, 0.0, 1.0)) * uBoost;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: THREE.DoubleSide
  });
  if (texUrl) bindAsyncTex(mat, "uTex", "uHasTex", texUrl, { repeat: false });
  return mat;
}

/**
 * 3. Google Flow / Veo 像素序列帧 Flipbook 播放材质
 * 读取 flow-to-spritesheet.py 产出的标准透明 PNG 图集（cols x rows），自动按 uProgress 逐帧播放
 * 支持 preserveColor=true（保留 Flow 原色）或 false（用 1D 修仙色板一键换五行颜色）
 */
export function createFlipbookMat({
  texUrl,
  cols = 4,
  rows = 4,
  frames = 16,
  palette = "thunder",
  preserveColor = true,
  boost = 1.06,
  additive = false,
  alphaCut = 0.14
} = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 }, // 0..1 自动映射到 0..frames-1 帧
      uAlpha: { value: 1.0 },
      uGrid: { value: new THREE.Vector3(cols, rows, frames) },
      uBoost: { value: boost },
      uAlphaCut: { value: alphaCut },
      uPreserve: { value: preserveColor ? 1.0 : 0.0 },
      uPalette: { value: getPaletteTex(palette) },
      uTex: { value: getPaletteTex(palette) },
      uHasTex: { value: 0.0 }
    },
    vertexShader: BASE_VERT,
    fragmentShader: /* glsl */ `
      uniform float uProgress, uAlpha, uBoost, uAlphaCut, uPreserve, uHasTex;
      uniform vec3 uGrid;
      uniform sampler2D uPalette, uTex;
      varying vec2 vUv;
      ${GLSL_COMMON}
      void main() {
        if (uHasTex < 0.5) discard;
        float idx = clamp(floor(uProgress * uGrid.z), 0.0, uGrid.z - 1.0);
        float col = mod(idx, uGrid.x);
        float row = floor(idx / uGrid.x);
        // Three.js UV 原点在左下角，而图集第 0 行在顶部
        vec2 cellUv = vec2(
          (col + vUv.x) / uGrid.x,
          1.0 - (row + 1.0 - vUv.y) / uGrid.y
        );
        vec4 s = texture2D(uTex, cellUv);
        float a = s.a * uAlpha;
        if (a < uAlphaCut) discard;
        if (a < 0.90 && a < bayer4(gl_FragCoord.xy)) discard;
        float lum = dot(s.rgb, vec3(0.299, 0.587, 0.114));
        vec3 baseCol = uPreserve > 0.5 ? s.rgb : samplePalette(uPalette, clamp(lum * 1.08, 0.0, 1.0));
        gl_FragColor = vec4(baseCol * uBoost, 1.0);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: THREE.DoubleSide
  });
  if (texUrl) bindAsyncTex(mat, "uTex", "uHasTex", texUrl, { repeat: false });
  return mat;
}

/**
 * 4. 护盾穹顶 / 冲击罩材质（菲涅尔边缘高亮 + 像素波纹扫描 + Bayer 消散）
 */
export function createShieldDomeMat({
  palette = "thunder",
  fps = 12,
  boost = 1.05
} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uAlpha: { value: 1.0 },
      uFps: { value: fps },
      uBoost: { value: boost },
      uPalette: { value: getPaletteTex(palette) }
    },
    vertexShader: BASE_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime, uProgress, uAlpha, uFps, uBoost;
      uniform sampler2D uPalette;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      ${GLSL_COMMON}
      void main() {
        float t = steppedTime(uTime, uFps);
        float fresnel = pow(1.0 - abs(dot(normalize(vNormalV), normalize(vViewDir))), 1.8);
        float scan = step(0.80, fract(vUv.y * 4.0 - t * 2.4));
        float cell = step(0.86, fract(vUv.x * 16.0)) * 0.32;
        float energy = clamp(fresnel * 0.92 + scan * 0.42 + cell * fresnel, 0.0, 1.0);
        float fade = uAlpha * (1.0 - smoothstep(0.45, 1.0, uProgress));
        if (energy * fade < 0.16) discard;
        if (energy * fade < bayer4(gl_FragCoord.xy)) discard;
        vec3 col = samplePalette(uPalette, energy * 0.85) * uBoost;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide
  });
}

/**
 * 5. 天雷电弧闪动材质（自上而下瞬时劈落 + 18FPS 阶梯闪烁 + 深紫电边与纯白电核强反差）
 */
export function createLightningMat({
  palette = "thunder",
  fps = 18,
  boost = 1.15
} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uFps: { value: fps },
      uBoost: { value: boost },
      uPalette: { value: getPaletteTex(palette) }
    },
    vertexShader: BASE_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime, uProgress, uFps, uBoost;
      uniform sampler2D uPalette;
      varying vec2 vUv;
      ${GLSL_COMMON}
      void main() {
        float t = steppedTime(uTime, uFps);
        // 前 16% 时间从天顶极速劈到底部
        float strike = smoothstep(0.0, 0.16, uProgress);
        if (vUv.y > strike) discard;
        // 丝带横截面：外沿浓郁电紫描边，中心 35% 为纯白灼目电核
        float core = 1.0 - abs(vUv.x * 2.0 - 1.0);
        float flicker = 0.78 + 0.22 * hash21(vec2(t * 19.0, floor(vUv.y * 12.0)));
        float fade = 1.0 - smoothstep(0.42, 1.0, uProgress);
        if (core * fade < 0.12) discard;
        if (core * fade < bayer4(gl_FragCoord.xy)) discard;
        float tone = core > 0.62 ? 0.95 : (core > 0.30 ? 0.52 : 0.20);
        vec3 col = samplePalette(uPalette, clamp(tone * flicker, 0.0, 1.0)) * uBoost;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide
  });
}

/**
 * 6. 御剑飞行 / 剑气长虹流光拖尾条带材质（结合 Google Flow 水墨剑气贴图 slash_mask.png + 12FPS 滚动 + 末端 Bayer 像素消散）
 * U: 0(剑身前端) -> 1(拖尾末端)，V: 0(左翼) -> 1(右翼)
 */
export function createRibbonTrailMat({
  palette = "sword",
  maskUrl = null,
  speed = 2.6,
  fps = 14,
  boost = 1.12
} = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uAlpha: { value: 1.0 },
      uSpeed: { value: speed },
      uFps: { value: fps },
      uBoost: { value: boost },
      uPalette: { value: getPaletteTex(palette) },
      uMask: { value: getPaletteTex(palette) },
      uHasMask: { value: 0.0 }
    },
    vertexShader: BASE_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime, uAlpha, uSpeed, uFps, uBoost, uHasMask;
      uniform sampler2D uPalette, uMask;
      varying vec2 vUv;
      ${GLSL_COMMON}
      void main() {
        float t = steppedTime(uTime, uFps);
        // U 越靠近尾端(1.0) 渐隐消散
        float tailFade = pow(1.0 - clamp(vUv.x, 0.0, 1.0), 0.72);
        // V 方向以中心线(0.5)为最亮剑脊，两侧飞翼拉丝
        float centerSym = 1.0 - abs(vUv.y * 2.0 - 1.0);
        float texVal = 0.0;
        if (uHasMask > 0.5) {
          // 把 slash_mask 对称折叠映射到长虹条带两侧，中心最亮，边缘飞白拉丝
          vec2 muv = vec2(fract(vUv.x * 1.4 - t * uSpeed), clamp(centerSym, 0.04, 0.96));
          vec4 ms = texture2D(uMask, muv);
          texVal = max(ms.r, ms.g) * ms.a;
        } else {
          texVal = centerSym * (0.65 + 0.35 * fbm2(vec2(vUv.x * 6.0 - t * uSpeed * 2.0, vUv.y * 4.0)));
        }
        float energy = max(texVal, centerSym * 0.45) * tailFade;
        if (energy < 0.12) discard;
        if (energy * uAlpha < bayer4(gl_FragCoord.xy)) discard;
        vec3 col = samplePalette(uPalette, clamp(energy * 1.18, 0.0, 1.0)) * uBoost;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide
  });
  if (maskUrl) bindAsyncTex(mat, "uMask", "uHasMask", maskUrl, { repeat: true });
  return mat;
}
