// v1.2 元气骑士风 2.5D Q 版像素角色精灵系统
// 为 15 位核心主角/NPC/妖兽提供面向镜头的高精手绘四向像素精灵（正待/正跑/背待/侧跑），
// 同时 100% 保留原有 3D 手部武器锚点（六阶金箍棒、十大传世神兵、剑刀葫杖拳套）与法器/剑匣/养剑葫 360° 炫酷挥砍！
import { THREE, CAM_YAW, LAYER_FX } from "./gfx.js";

/** 首批 15 位（14 类 + 主角外门服）核心角色/妖兽精灵配置表 */
export const SPRITE_ROSTER = {
  hero:       { file: "hero.png",       h: 1.38, yOff: 0.01 },
  hero_sect:  { file: "hero_sect.png",  h: 1.38, yOff: 0.01 },
  ycs:        { file: "ycs.png",        h: 1.36, yOff: 0.01 },
  ay:         { file: "ay.png",         h: 1.34, yOff: 0.01 },
  lsn:        { file: "lsn.png",        h: 1.36, yOff: 0.01 },
  jxm:        { file: "jxm.png",        h: 1.36, yOff: 0.01 },
  zfy:        { file: "zfy.png",        h: 1.38, yOff: 0.01 },
  qx:         { file: "qx.png",         h: 1.42, yOff: 0.01 },
  sm:         { file: "sm.png",         h: 1.40, yOff: 0.01 },
  boss:       { file: "boss.png",       h: 1.44, yOff: 0.01 },
  blood_lord: { file: "blood_lord.png", h: 1.46, yOff: 0.01 },
  wolf:       { file: "wolf.png",       h: 1.04, yOff: 0.01, quad: true },
  bandit:     { file: "bandit.png",     h: 1.36, yOff: 0.01 },
  siren_gen:  { file: "siren_gen.png",  h: 1.44, yOff: 0.01 },
  puppet:     { file: "puppet.png",     h: 1.36, yOff: 0.01 }
};

const _cache = new Map();
const _loader = new THREE.TextureLoader();
if (typeof location !== "undefined" && location.protocol === "file:") _loader.setCrossOrigin("");

// 所有精灵面板共享同一单位底对齐平面（底边在 y=0，顶边在 y=1），确保切图 0 几何泄漏
const _unitQuad = new THREE.PlaneGeometry(1, 1);
_unitQuad.translate(0, 0.5, 0);
_unitQuad.userData.sharedGeo = true;

// 共享 1×1 透明占位纹理（贴图异步加载完前精灵不可见，无缝显示阶段一 Q 版 3D 骨架）
const _blankTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, THREE.RGBAFormat);
_blankTex.minFilter = _blankTex.magFilter = THREE.NearestFilter;
_blankTex.needsUpdate = true;

/** 按需异步加载 256×64（4 帧横排）像素精灵图，全局缓存零重复分配 */
export function loadSpriteTex(kind) {
  const cfg = SPRITE_ROSTER[kind];
  if (!cfg) return null;
  let entry = _cache.get(kind);
  if (entry) return entry;

  entry = { tex: _blankTex, ready: false, failed: false, cfg, callbacks: [] };
  _cache.set(kind, entry);

  const url = `./sprites/${cfg.file}`;
  _loader.load(
    url,
    (tex) => {
      tex.minFilter = tex.magFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      entry.tex = tex;
      entry.ready = true;
      for (const fn of entry.callbacks) fn(tex);
      entry.callbacks.length = 0;
    },
    undefined,
    () => {
      entry.failed = true;
      entry.callbacks.length = 0;
    }
  );
  return entry;
}

/**
 * 构造 2.5D 面向镜头 Q 版像素精灵着色器材质（支持 4 帧 UV 切换、水平翻转、60ms 受击纯白闪帧、真实深度写入与模板剪影）
 * 特点：自带 alphaTest=0.5 真实写入深度，完美参与场景遮挡与树后/墙后人形剪影！
 */
function createSpriteMat(tex) {
  const uniforms = {
    uMap: { value: tex },
    uFrame: { value: 0 },      // 0: 正待, 1: 正跑, 2: 背待, 3: 侧跑
    uFlipX: { value: 0 },      // 1: 水平镜像（用于向左跑动）
    uFlash: { value: 0 },      // 0..1 受击纯白高光闪帧
    uOpacity: { value: 1 }
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: false,
    depthWrite: true,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uFrame, uFlipX, uFlash, uOpacity;
      varying vec2 vUv;
      void main() {
        float u = uFlipX > 0.5 ? (1.0 - vUv.x) : vUv.x;
        // 锁死单格内部 0.5px 内缩防四帧之间边缘串色
        float lu = 0.008 + clamp(u, 0.0, 1.0) * 0.984;
        float lv = 0.008 + clamp(vUv.y, 0.0, 1.0) * 0.984;
        vec2 atlasUv = vec2((floor(uFrame + 0.5) + lu) * 0.25, lv);
        vec4 texel = texture2D(uMap, atlasUv);
        if (texel.a < 0.5) discard;
        vec3 col = mix(texel.rgb, vec3(1.45, 1.45, 1.45), clamp(uFlash, 0.0, 1.0));
        gl_FragColor = vec4(col, uOpacity);
      }
    `
  });
  return mat;
}

/** 构造与精灵共享当前帧 UV 与翻转状态的纯色模板剪影代理材质（确保树后/墙后透出精准人形轮廓而非方框！） */
export function createSpriteSilhouetteMat(spriteMesh, color, ref) {
  const srcU = spriteMesh.material.uniforms;
  const c = new THREE.Color(color);
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: srcU.uMap,
      uFrame: srcU.uFrame,
      uFlipX: srcU.uFlipX,
      uColor: { value: new THREE.Vector3(c.r, c.g, c.b) }
    },
    depthFunc: THREE.GreaterDepth,
    depthWrite: false,
    stencilWrite: true,
    stencilWriteMask: 0,
    stencilRef: ref,
    stencilFunc: THREE.NotEqualStencilFunc,
    polygonOffset: true,
    polygonOffsetFactor: 0,
    polygonOffsetUnits: -1,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uFrame, uFlipX;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float u = uFlipX > 0.5 ? (1.0 - vUv.x) : vUv.x;
        float lu = 0.008 + clamp(u, 0.0, 1.0) * 0.984;
        float lv = 0.008 + clamp(vUv.y, 0.0, 1.0) * 0.984;
        vec2 atlasUv = vec2((floor(uFrame + 0.5) + lu) * 0.25, lv);
        if (texture2D(uMap, atlasUv).a < 0.5) discard;
        gl_FragColor = vec4(uColor, 1.0);
      }
    `
  });
}

/**
 * 为支持精灵的角色挂载 2.5D Q 版像素精灵节点
 * @param {object} A - makeHumanoid 或 makeWolf 返回的角色句柄
 * @param {string} kind - 角色外观 ID（如 "hero", "ycs", "wolf"）
 * @param {Array<THREE.Mesh>} bodyMeshes - 原 3D 身体网格列表（精灵加载就绪后自动隐藏，仅保留独立 3D 武器与背饰！）
 */
export function attachPixelSprite(A, kind, bodyMeshes) {
  const entry = loadSpriteTex(kind);
  if (!entry) return null;

  const cfg = entry.cfg;
  const mat = createSpriteMat(entry.tex);
  const mesh = new THREE.Mesh(_unitQuad, mat);
  mesh.scale.set(cfg.h, cfg.h, 1);
  mesh.position.set(0, cfg.yOff, 0);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.visible = false; // 贴图未就绪前隐藏，保证阶段一 Q 版 3D 模型无缝兜底
  // 放在 LAYER_FX：在 rtColor 中正常写入彩色/真实透明裁切深度/模板与深墨外描边，同时跳过 rtNormal 法线通道，100% 消除矩形边缘线伪影！
  mesh.layers.set(LAYER_FX);
  mesh.userData.sharedGeo = true;
  mesh.userData.sil = true;
  mesh.userData.isPixelSprite = true;

  // 挂在 A.body 下：自动继承 Q 版弹性压扁回弹（Squash & Stretch）、奔跑蹦跳与缩放！
  A.body.add(mesh);

  const state = {
    kind,
    entry,
    mesh,
    mat,
    bodyMeshes,
    active: false,
    h: cfg.h,
    yOff: cfg.yOff,
    quad: !!cfg.quad
  };

  const activate = (tex) => {
    if (state.active) return;
    mat.uniforms.uMap.value = tex;
    mat.needsUpdate = false;
    state.active = true;
    mesh.visible = true;
    for (const bm of bodyMeshes) bm.visible = false;
  };

  if (entry.ready) activate(entry.tex);
  else entry.callbacks.push(activate);

  A.pixelSprite = state;
  return state;
}

/**
 * 每帧驱动 2.5D 像素精灵：
 * 1) 自动反向抵消角色旋转，使精灵始终正对正交镜头（CAM_YAW）且微仰防透视畸变；
 * 2) 按角色朝向与相机方向相对夹角无缝切换 4 帧（正面待机 / 正面迈步 / 背面待机 / 侧身迈步+左右镜像）；
 * 3) 响应 60ms 受击纯白高光闪帧（hitFlash / flash）与倒地躺倒姿态！
 */
export function updatePixelSprite(A, st, t, sp) {
  const ps = A.pixelSprite;
  if (!ps || !ps.active) return;

  const m = ps.mesh;
  const u = ps.mat.uniforms;

  // 计算角色世界偏航角与镜头正前方向（CAM_YAW）的相对夹角
  const rootYaw = A.root.rotation.y + (A.bodyPivot ? A.bodyPivot.rotation.y : 0);
  let rel = rootYaw - CAM_YAW;
  // 归一化到 [-π, π]：0 表示正面对相机，±π 表示背对相机，+π/2 朝右，-π/2 朝左
  rel = Math.atan2(Math.sin(rel), Math.cos(rel));
  const absRel = Math.abs(rel);

  let frame = 0;
  let flipX = 0;
  const runTick = Math.floor(t * 7.5) & 1;

  if (absRel > 2.22) {
    // 朝向镜头后方 → 背面帧（奔跑时利用轻微左右翻转制造脚步交替动感）
    frame = 2;
    flipX = sp > 0.12 ? runTick : 0;
  } else if (absRel > 0.92) {
    // 朝向左侧或右侧 → 侧身迈步帧 + 左右自动镜像（原图 Col 4 朝右）
    frame = 3;
    flipX = rel < 0 ? 1 : 0;
  } else {
    // 朝向镜头前方 → 静止用正面待机（0），跑动/攻击在 0 与 1 之间俏皮交替
    frame = (sp > 0.12 || st.attack) ? (runTick ? 1 : 0) : 0;
    flipX = 0;
  }

  u.uFrame.value = frame;
  u.uFlipX.value = flipX;

  // 受击 60ms 纯白高光闪帧同步
  if (A.hitFlash > 0) {
    u.uFlash.value = 1.0;
  } else if (A.flash > 0) {
    u.uFlash.value = A.flash > 0.35 ? 1.0 : A.flash * 1.8;
  } else {
    u.uFlash.value = 0.0;
  }

  // 反向抵消 bodyPivot + root 的 Y 旋转，使 2.5D 像素立牌恒定面向正交相机
  // 同时略微抵消 body 的前倾 lean，保持像素脸蛋清晰不歪斜（死亡倒地时随 body 躺平）
  if (st.dead) {
    m.rotation.set(0, -rootYaw + CAM_YAW, 0);
    m.position.y = ps.yOff;
  } else {
    m.rotation.order = "YXZ";
    m.rotation.set(-0.22 - (A.body.rotation.x || 0) * 0.55, -rootYaw + CAM_YAW, 0);
    m.position.y = st.sit ? (ps.yOff - 0.06) : ps.yOff;
  }
}
