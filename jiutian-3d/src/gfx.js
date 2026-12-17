// 高清档：原生分辨率 + 反壳描边 + 同通道边缘抗锯齿；像素档：深度/法线描边 + 最近邻放大。
// 描边算法改编自 three.js 示例 RenderPixelatedPass（MIT，作者 Kody King）。
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { addAnimeOutline, animeMaterial, setAnimeHeight } from "./anime-shader.js";

export const LAYER_FX = 1;               // 特效层：不参与法线描边
export const CAM_YAW = 0.3, CAM_PITCH = 0.7;

/* ---------- v2.0 画面风格：hd = 高清 3D 卡通（默认，真 3D 骨骼角色 + 原生分辨率 + 轮辋高光）/ pixel = 复古像素（低分辨率 + 2.5D 像素精灵） ---------- */
const STYLE_KEY = "jt3d.gfx.style";
export function getGfxStyle() {
  try { return localStorage.getItem(STYLE_KEY) === "pixel" ? "pixel" : "hd"; } catch { return "hd"; }
}
export function setGfxStyle(s) {
  try { localStorage.setItem(STYLE_KEY, s === "pixel" ? "pixel" : "hd"); } catch {}
}

/* ---------- 色阶渐变（元气骑士风：冷青暗部 + 暖阳明亮高光） ---------- */
export const gradTex = (() => {
  // 4 阶卡通色阶：暗部偏清透冷青紫，告别脏灰黑；亮部微暖白提升明快感
  const d = new Uint8Array([
    104, 112, 144, 255,
    166, 172, 194, 255,
    220, 222, 226, 255,
    255, 253, 244, 255
  ]);
  const t = new THREE.DataTexture(d, 4, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  return t;
})();
export const vcMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradTex });
vcMat.userData.sharedMat = true;

// 像素质感材质与树冠/树荫合批挂钩（由 pixel-tiles.js 启动时注册，避免循环依赖）
const _pixelHooks = { propMat: null, attachExtras: null };
export function registerPixelHooks(hooks) {
  if (hooks.propMat) _pixelHooks.propMat = hooks.propMat;
  if (hooks.attachExtras) _pixelHooks.attachExtras = hooks.attachExtras;
}
// 不写入 userData：SkeletonUtils.clone 不应继承原对象的释放权。
const cleanup = new WeakMap();
export function onTreeDispose(root, fn) {
  if (!cleanup.has(root)) cleanup.set(root, []);
  cleanup.get(root).push(fn);
}
// 销毁独占的场景树。轮廓与实体共用几何；全局渐变、缓存几何和贴图由资源池持有。
export function disposeTree(root, ownGeo = true) {
  if (!root) return;
  root.removeFromParent();
  const geometries = new Set(), materials = new Set(), skeletons = new Set();
  function collect(o, own) {
    const hooks = cleanup.get(o);
    if (hooks) { cleanup.delete(o); for (const fn of hooks) fn(); }
    // 真 3D 骨骼角色：母骨架骨骼纹理随角色回收（几何体由 GLB 模板共享不销毁）
    if (o.isSkinnedMesh && o.skeleton && !o.userData.sharedSkeleton) skeletons.add(o.skeleton);
    const local = own && !o.userData.sharedGeo;
    if (local && o.geometry && !o.geometry.userData.sharedGeo) geometries.add(o.geometry);
    if (o.material && !o.userData.sharedMat) {
      if (Array.isArray(o.material)) for (const m of o.material) materials.add(m);
      else materials.add(o.material);
    }
    if (o.isLight) o.shadow?.dispose();
    if (o.isInstancedMesh) o.dispose();
    for (const ring of o.userData.ownToruses || []) geometries.add(ring.geometry);
    for (const child of o.children) collect(child, local);
  }
  collect(root, ownGeo);
  for (const g of geometries) g.dispose();
  for (const m of materials) if (m && m !== vcMat && !m.userData.sharedMat) m.dispose();
  for (const s of skeletons) s.dispose();
}
export function makeActorMat() {
  return getGfxStyle() === "hd" ? animeMaterial(vcMat, 0xffffff, "weapon")
    : new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradTex });
}
export function glowMat(color, opacity = 1) {
  return new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
}

/* ---------- 体素式建模器：把一堆带颜色的方块 / 柱 / 锥合并成一个网格 ---------- */
const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(1, 1, 1), _p = new THREE.Vector3();
export class VB {
  constructor() { this.g = []; this.extras = []; }
  _push(geo, x, y, z, color, rx = 0, ry = 0, rz = 0) {
    if (rx || ry || rz) { _e.set(rx, ry, rz); _q.setFromEuler(_e); } else _q.identity();
    _m.compose(_p.set(x, y, z), _q, _s.set(1, 1, 1));
    geo.applyMatrix4(_m);
    const n = geo.attributes.position.count, col = new Float32Array(n * 3);
    _c.set(color);
    for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.deleteAttribute("uv");
    this.g.push(geo.index ? geo.toNonIndexed() : geo);
    return this;
  }
  /** 方块：中心 (x,y,z)，尺寸 (w,h,d) */
  box(x, y, z, w, h, d, color, rx = 0, ry = 0, rz = 0) { return this._push(new THREE.BoxGeometry(w, h, d), x, y, z, color, rx, ry, rz); }
  /** 落地方块：底面中心在 (x,y,z) */
  boxB(x, y, z, w, h, d, color, ry = 0) { return this.box(x, y + h / 2, z, w, h, d, color, 0, ry, 0); }
  cyl(x, y, z, rt, rb, h, color, seg = 6, rx = 0, ry = 0, rz = 0) { return this._push(new THREE.CylinderGeometry(rt, rb, h, seg), x, y, z, color, rx, ry, rz); }
  cone(x, y, z, r, h, color, seg = 6, ry = 0) { return this._push(new THREE.ConeGeometry(r, h, seg), x, y, z, color, 0, ry, 0); }
  blob(x, y, z, r, color, sy = 1, detail = 0) { const g = new THREE.IcosahedronGeometry(r, detail); g.scale(1, sy, 1); return this._push(g, x, y, z, color); }
  /** 登记手绘圆润像素树冠卡面（构建 mesh 时统一合批为 1 DrawCall） */
  addCrown(x, y, z, r, kind = "broad", tint = 0xffffff, sy = 0.92, flip = false) {
    this.extras.push({ type: "crown", x, y, z, r, kind, tint, sy, flip });
    return this;
  }
  /** 登记柔和地面椭圆树荫/物件接触影（构建 mesh 时统一合批为 1 DrawCall） */
  addShadow(x, y, z, rx, rz, opacity = 0.34) {
    this.extras.push({ type: "shadow", x, y, z, rx, rz, opacity });
    return this;
  }
  /** 登记暖光灯笼/灵灯柔光晕球（挂 LAYER_FX，不参与描边） */
  addHalo(x, y, z, r, color = 0xffaa44) {
    this.extras.push({ type: "halo", x, y, z, r, color });
    return this;
  }
  /** 把另一个建模器整体搬过来（平移 + 三维欧拉旋转，默认仅绕 Y 旋转保持向后兼容） */
  add(vb, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    _q.setFromEuler(_e.set(rx, ry, rz)); _m.compose(_p.set(x, y, z), _q, _s.set(1, 1, 1));
    for (const g of vb.g) { const c = g.clone(); c.applyMatrix4(_m); this.g.push(c); }
    if (vb.extras && vb.extras.length) {
      const tmp = new THREE.Vector3();
      for (const ex of vb.extras) {
        tmp.set(ex.x, ex.y, ex.z).applyMatrix4(_m);
        this.extras.push({ ...ex, x: tmp.x, y: tmp.y, z: tmp.z });
      }
    }
    return this;
  }
  geo() {
    if (!this.g.length) return new THREE.BufferGeometry();
    const g = mergeGeometries(this.g, false);
    g.computeVertexNormals();
    return g;
  }
  mesh(mat, shadow = true) {
    // 未显式指定材质时默认使用手绘像素质感建筑材质（保留显式传入 vcMat 或自定义材质）
    const useMat = mat === undefined ? (_pixelHooks.propMat || vcMat) : mat;
    const m = new THREE.Mesh(this.geo(), useMat);
    m.castShadow = shadow; m.receiveShadow = true;
    if (mat === undefined && shadow && getGfxStyle() === "hd" && !this.extras.some(e => e.type === "crown")) {
      addAnimeOutline(m, "prop");
    }
    if (this.extras.length && _pixelHooks.attachExtras) {
      _pixelHooks.attachExtras(m, this.extras, shadow);
    }
    return m;
  }
}

/** Android WebView 兼容的二进制读取（file:// 下 status 为 0） */
export function xhrArrayBuffer(url) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("GET", url, true);
    x.responseType = "arraybuffer";
    x.onload = () => {
      if ((x.status === 200 || x.status === 0) && x.response && x.response.byteLength > 12) resolve(x.response);
      else reject(new Error("GLB 读取失败 status=" + x.status));
    };
    x.onerror = () => reject(new Error("GLB 网络错误 " + url));
    x.send();
  });
}

// 内嵌贴图交给 GLTFLoader；WebView 里仅将外链本地文件转成可供解码器读取的 Blob。
export async function parsePack(url) {
  const data = await xhrArrayBuffer(url), loader = new GLTFLoader(), blobs = new Map();
  const base = new URL(url, document.baseURI);
  if (base.protocol === "file:") loader.register(({ json }) => ({
    name: "jtLocalAssets",
    async beforeRoot() {
      for (const item of [...(json.buffers || []), ...(json.images || [])]) {
        if (!item.uri || /^(data|blob):/i.test(item.uri)) continue;
        const src = new URL(item.uri, base);
        if (src.protocol !== "file:") continue;
        if (!blobs.has(src.href)) {
          const bytes = await xhrArrayBuffer(src.href);
          blobs.set(src.href, URL.createObjectURL(new Blob([bytes], { type: item.mimeType || "" })));
        }
        item.uri = blobs.get(src.href);
      }
    }
  }));
  try {
    return await new Promise((ok, bad) => loader.parse(data, THREE.LoaderUtils.extractUrlBase(base.href), ok, bad));
  } finally {
    for (const blob of blobs.values()) URL.revokeObjectURL(blob);
  }
}

/** 地图在 scene.add(tm) 后调用 loadPropPack(undefined, tm) 即可异步替换整批外观，不改碰撞。 */
export async function loadPropPack(url = "./models/props-town.glb", fallback = null) {
  const parent = fallback?.parent;
  if (fallback && (!parent || getGfxStyle() !== "hd")) return null;
  let cancelled = false;
  if (fallback) onTreeDispose(fallback, () => { cancelled = true; });
  const mats = new Map(), textures = new Set();
  const release = () => {
    const images = new Set();
    for (const t of textures) { images.add(t.image); t.dispose(); }
    for (const image of images) image?.close?.();
    textures.clear();
  };
  const convert = (source) => {
    if (!mats.has(source)) {
      for (const v of Object.values(source)) if (v?.isTexture) textures.add(v);
      mats.set(source, animeMaterial(source, source.color, "prop"));
    }
    return mats.get(source);
  };
  try {
    const { scene } = await parsePack(url), meshes = [];
    scene.traverse(o => { if (o.isMesh) meshes.push(o); });

    for (const mesh of meshes) {
      const src = mesh.material;
      mesh.material = Array.isArray(src) ? src.map(convert) : convert(src);
      mesh.castShadow = Array.isArray(src) ? src.some(m => !m.transparent) : !src.transparent; mesh.receiveShadow = true;
      addAnimeOutline(mesh, "prop");
    }
    onTreeDispose(scene, release);
    if (!meshes.length || cancelled || (fallback && fallback.parent !== parent)) {
      disposeTree(scene);
      return null;
    }
    if (fallback) {
      parent.add(scene);
      fallback.visible = false;
      onTreeDispose(scene, () => { if (!cancelled) fallback.visible = true; });
    }
    return scene;
  } catch {
    release();
    return null;
  } finally {
    for (const source of mats.keys()) source.dispose();
  }
}

/* ---------- 渲染器 ---------- */
export class Gfx {
  loadPropPack(url, fallback) { return loadPropPack(url, fallback); }
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: true, powerPreference: "high-performance" });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.BasicShadowMap;
    r.autoClear = true;
    this.scene = new THREE.Scene();
    this.scene.addEventListener("childadded", ({child}) => {
      if (this.style !== "hd" || !child.isGroup) return;
      // 仅调整地图的天光色温，保留昼夜系统对太阳、强度和雾色的控制。
      for (const light of child.children) if (light.isHemisphereLight) {
        light.color.setHex(0xe3eeff);
        light.groundColor.setHex(0xb79b90);
      }
    });
    this.scene.background = new THREE.Color(0x1a1a2e);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
    this.cam.layers.enable(LAYER_FX);
    this.target = new THREE.Vector3();
    this.viewHalf = 4.55;                // 屏幕短边一半对应的世界长度
    this.shake = 0; this.zoom = 1; this.focus = 1;
    // 正交相机离目标恒为六十米。雾以目标平面为起点，在现有深度合成里计算，
    // 避免全场景雾化冲淡主角、模板剪影和近身的命中特效。
    this.mist = new THREE.FogExp2(0,0);
    this.sub = new THREE.Vector2();      // 亚像素平滑滚动偏移
    this.normalMat = new THREE.MeshNormalMaterial();
    this.fsScene = new THREE.Scene();
    this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.fsMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null }, tDepth: { value: null }, tNormal: { value: null },
        res: { value: new THREE.Vector4() }, sub: { value: this.sub }, scl: { value: new THREE.Vector2(1, 1) },
        air: { value: new THREE.Vector4(0,0,0,0) },
        hd: { value: false }, normalEdge: { value: 0.045 }, depthEdge: { value: 0.72 },
        tint: { value: new THREE.Vector3(1, 1, 1) }, fade: { value: 0 }, vig: { value: 0.14 }, ew: { value: 1 }
      },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: `
        uniform sampler2D tDiffuse, tDepth, tNormal; uniform vec4 res; uniform vec2 sub, scl;
        uniform vec4 air; uniform bool hd;
        uniform float normalEdge, depthEdge, fade, vig, ew; uniform vec3 tint; varying vec2 vUv;
        float getDepth(vec2 uv, int x, int y){ return texture2D(tDepth, uv + vec2(x, y) * res.zw * ew).r; }
        vec3 getNormal(vec2 uv, int x, int y){ return texture2D(tNormal, uv + vec2(x, y) * res.zw * ew).rgb * 2.0 - 1.0; }
        float depthEdgeIndicator(vec2 uv, float depth){
          float diff = 0.0;
          diff += clamp(getDepth(uv, 1, 0) - depth, 0.0, 1.0);
          diff += clamp(getDepth(uv, -1, 0) - depth, 0.0, 1.0);
          diff += clamp(getDepth(uv, 0, 1) - depth, 0.0, 1.0);
          diff += clamp(getDepth(uv, 0, -1) - depth, 0.0, 1.0);
          return floor(smoothstep(0.0022, 0.0046, diff) * 2.0) / 2.0;
        }
        float neighborNormalEdgeIndicator(vec2 uv, int x, int y, float depth, vec3 normal){
          float depthDiff = getDepth(uv, x, y) - depth;
          vec3 neighborNormal = getNormal(uv, x, y);
          vec3 bias = vec3(1.0, 1.0, 1.0);
          float normalDiff = dot(normal - neighborNormal, bias);
          float normalIndicator = clamp(smoothstep(-0.01, 0.01, normalDiff), 0.0, 1.0);
          float depthIndicator = clamp(sign(depthDiff * 0.25 + 0.0025), 0.0, 1.0);
          return (1.0 - dot(normal, neighborNormal)) * depthIndicator * normalIndicator;
        }
        float normalEdgeIndicator(vec2 uv, float depth, vec3 normal){
          float ind = 0.0;
          ind += neighborNormalEdgeIndicator(uv, 0, -1, depth, normal);
          ind += neighborNormalEdgeIndicator(uv, 0, 1, depth, normal);
          ind += neighborNormalEdgeIndicator(uv, -1, 0, depth, normal);
          ind += neighborNormalEdgeIndicator(uv, 1, 0, depth, normal);
          return step(0.1, ind);
        }
        // 在原合成通道内沿高反差边缘的切向取两点；低反差区、细线中心不做整屏模糊。
        float lumaAt(vec2 uv) { return dot(texture2D(tDiffuse,uv).rgb, vec3(.299,.587,.114)); }
        vec3 smoothInk(vec2 uv, vec3 center) {
          vec2 stepUV = res.zw * .75;
          float nw = lumaAt(uv + vec2(-stepUV.x, stepUV.y));
          float ne = lumaAt(uv + stepUV);
          float sw = lumaAt(uv - stepUV);
          float se = lumaAt(uv + vec2(stepUV.x, -stepUV.y));
          vec2 tangent = vec2(sw + se - nw - ne, ne + se - nw - sw);
          float contrast = dot(tangent,tangent);
          if (contrast < .012) return center;
          vec2 offset = .70 * res.zw * tangent * inversesqrt(contrast);
          vec3 sides = texture2D(tDiffuse,uv + offset).rgb + texture2D(tDiffuse,uv - offset).rgb;
          return mix(center, sides*.5, .6 * smoothstep(.012,.24,contrast));
        }
        void main(){
          vec2 uv = vUv * scl + (1.0 + sub) * res.zw;
          if (!hd) uv = (floor(uv * res.xy) + 0.5) * res.zw;
          vec4 texel = texture2D(tDiffuse, uv);
          float depth = getDepth(uv, 0, 0);
          vec3 outlined;
          if (hd) {
            outlined = smoothInk(uv,texel.rgb);
          } else {
            vec3 normal = getNormal(uv, 0, 0);
            float dei = depthEdgeIndicator(uv, depth);
            float nei = normalEdgeIndicator(uv, depth, normal);
            vec3 baseCol = texel.rgb * (1.0 + normalEdge * nei);
            vec3 inkCol = vec3(0.085, 0.072, 0.115);
            outlined = mix(baseCol, inkCol, clamp(depthEdge * dei, 0.0, 0.85));
            float luma = dot(outlined, vec3(0.299, 0.587, 0.114));
            outlined = mix(vec3(luma), outlined, 1.09);
          }
          float rawDist = max(0., depth * 199.9 + .1 - 61.5);
          float distanceToPlane = rawDist * air.w;
          // 反壳保持深度只读，远处背景不能把人物剪影洗成雾色。
          float mist = min(0.64, 1. - exp(-distanceToPlane * distanceToPlane)) * (hd ? texel.a : 1.);
          vec3 col = mix(outlined, air.rgb, mist) * tint;
          vec2 q = vUv - 0.5; col *= 1.0 - vig * dot(q, q) * 1.45;   // 柔和暗角
          col = mix(col, vec3(0.0), fade);
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
      depthTest: false, depthWrite: false
    });
    this.fsScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.fsMat));
    this.resize();
    addEventListener("resize", () => this.resize());
  }
  _calcPx(w, h) {
    // 分档像素密度：精致/默认档按短边 / 256 提升清晰度（手机横屏短边 ~390 时 px=1.5，告别粗马赛克）；流畅档保守以稳跑 60fps
    let low = false;
    try { low = localStorage.getItem("jt3d.terrain.quality") === "low"; } catch {}
    const shortSide = Math.min(w, h);
    if (getGfxStyle() === "hd") {
      // 高清 3D：按设备像素渲染（上限 2x），流畅档回落到 CSS 像素，保证小米 14 横屏稳 60fps
      const dpr = Math.min(devicePixelRatio || 1, 2);
      return low ? 1 : Math.max(0.5, 1 / dpr);
    }
    if (low) return Math.max(2, Math.round(shortSide / 205));
    const raw = shortSide / 256;
    return Math.max(1.25, Math.round(raw * 2) / 2);
  }
  refreshPixelDensity() {
    const nextPx = this._calcPx(Math.max(1, innerWidth), Math.max(1, innerHeight));
    if (nextPx !== this.px) this.resize();
  }
  resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    const px = this.px = this._calcPx(w, h);                                 // 一个“游戏像素”占多少 CSS 像素
    const rw = this.rw = Math.ceil(w / px) + 2, rh = this.rh = Math.ceil(h / px) + 2;
    this.rtColor?.dispose(); this.rtNormal?.dispose();
    // 深度描边和角色模板共用同一张 D24S8 纹理，避免深度附件与模板附件不匹配。
    const depthTexture = new THREE.DepthTexture(rw, rh, THREE.UnsignedInt248Type);
    depthTexture.format = THREE.DepthStencilFormat;
    this.style = getGfxStyle();
    const hd = this.style === "hd";
    const filter = hd ? THREE.LinearFilter : THREE.NearestFilter;
    this.rtColor = new THREE.WebGLRenderTarget(rw, rh, {
      minFilter: filter, magFilter: filter, depthTexture, stencilBuffer: true
    });
    setAnimeHeight(h);
    this.rtNormal = hd ? null : new THREE.WebGLRenderTarget(rw, rh, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const u = this.fsMat.uniforms;
    u.tDiffuse.value = this.rtColor.texture; u.tDepth.value = this.rtColor.depthTexture; u.tNormal.value = this.rtNormal?.texture || null;
    u.res.value.set(rw, rh, 1 / rw, 1 / rh);
    u.scl.value.set(w / px / rw, h / px / rh);
    // 高清档只画几何墨线，避免深度分界再次给颊侧、耳朵和袖口描出锯齿。
    u.hd.value = hd;
    u.ew.value = 1;
    this.w = w; this.h = h; this.portrait = h > w;
    this._frustum();
  }
  _frustum() {
    const half = this.viewHalf / (this.zoom*this.focus), a = this.rw / this.rh;
    let hw, hh;
    if (a < 1) { hw = half; hh = half / a; } else { hh = half; hw = half * a; }
    const c = this.cam; c.left = -hw; c.right = hw; c.top = hh; c.bottom = -hh; c.updateProjectionMatrix();
    this.texel = (2 * hh) / this.rh;      // 一个纹素对应的世界长度
    this.halfW = hw; this.halfH = hh;
  }
  setMist(density, tintHex = null, tintMix = 0) {
    const fog = this.mist;
    fog.color.copy(this.scene.background);
    if (tintHex != null && tintMix > 0) {
      // 将地貌大气色与随昼夜流转的当前天色柔和融合，兼顾地形氛围与清晨/黄昏/夜晚光影统一
      const t = this.fsMat.uniforms.tint.value;
      const dayLum = Math.max(0.28, Math.min(1, (t.x + t.y + t.z) / 3));
      _c.setHex(tintHex).multiplyScalar(dayLum);
      fog.color.lerp(_c, tintMix);
    }
    fog.density = density;
    this.fsMat.uniforms.air.value.set(fog.color.r, fog.color.g, fog.color.b, fog.density);
  }
  setFocus(v) { if(this.focus!==v) { this.focus=v;this._frustum(); } }
  setZoom(z) { if (Math.abs(z - this.zoom) > 1e-4) { this.zoom = z; this._frustum(); } }
  /** 让相机对准 target，并把相机位置吸附到像素网格（余数交给全屏着色器做亚像素平移，画面既稳又顺） */
  updateCamera(dt) {
    const c = this.cam, cy = Math.cos(CAM_YAW), sy = Math.sin(CAM_YAW), cp = Math.cos(CAM_PITCH), sp = Math.sin(CAM_PITCH);
    const dir = _p.set(sy * cp, sp, cy * cp);
    let tx = this.target.x, ty = this.target.y, tz = this.target.z;
    if (this.shake > 0.001) {
      tx += (Math.random() - 0.5) * this.shake; ty += (Math.random() - 0.5) * this.shake * 0.6; tz += (Math.random() - 0.5) * this.shake;
      this.shake *= Math.pow(0.0008, dt);
    } else this.shake = 0;
    c.position.set(tx + dir.x * 60, ty + dir.y * 60, tz + dir.z * 60);
    c.lookAt(tx, ty, tz);
    c.updateMatrixWorld();
    if (this.style === "hd") {
      this.sub.set(0, 0);
      return;
    }
    const e = c.matrixWorld.elements, t = this.texel;
    const rx = e[0], ry = e[1], rz = e[2], ux = e[4], uy = e[5], uz = e[6];
    const pr = c.position.x * rx + c.position.y * ry + c.position.z * rz;
    const pu = c.position.x * ux + c.position.y * uy + c.position.z * uz;
    const sr = Math.round(pr / t) * t, su = Math.round(pu / t) * t;
    c.position.x += rx * (sr - pr) + ux * (su - pu);
    c.position.y += ry * (sr - pr) + uy * (su - pu);
    c.position.z += rz * (sr - pr) + uz * (su - pu);
    c.updateMatrixWorld();
    this.sub.set((pr - sr) / t, (pu - su) / t);
  }
  render() {
    const r = this.renderer, c = this.cam;
    // 纯色背景会强制自动清屏。两次离屏绘制都只清一次，模板每帧从 0（场景）开始。
    const bg = this.scene.background, auto = r.autoClear;
    r.autoClear = false; this.scene.background = null;
    r.setRenderTarget(this.rtColor); r.setClearColor(bg, 1);
    r.clear(true, true, true); r.render(this.scene, c);
    if (this.rtNormal) {
      c.layers.disable(LAYER_FX);
      this.scene.overrideMaterial = this.normalMat;
      r.setRenderTarget(this.rtNormal); r.setClearColor(0x8080ff, 1);
      r.clear(true, true, false); r.render(this.scene, c);
      this.scene.overrideMaterial = null;
      c.layers.enable(LAYER_FX);
    }
    this.scene.background = bg; r.autoClear = auto;
    r.setRenderTarget(null); r.render(this.fsScene, this.fsCam);
  }
  /** 世界坐标 → 屏幕 CSS 像素 */
  project(v, out) {
    _p.copy(v).project(this.cam);
    out.x = ((_p.x * 0.5 + 0.5) * this.rw - 1 - this.sub.x) * this.px;
    out.y = this.h - ((_p.y * 0.5 + 0.5) * this.rh - 1 - this.sub.y) * this.px;
    out.z = _p.z;
    return out;
  }
}
export { THREE };
