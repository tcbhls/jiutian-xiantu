// 对话头像：优先使用 assets/portraits/*.png 的 256×256 国风像素透明立绘；
// 未收录立绘的角色自动回退为 3D 模型离屏渲染半身像（闭口 / 张口 / 闭眼三帧），按外观缓存。
import { THREE, disposeTree } from "./gfx.js";
import { makeHumanoid, animateHumanoid } from "./actors.js";

/** 已制作高清透明立绘的外观表（相对 dist/ 根目录，严格对应《九天仙途》原著外貌设定） */
export const SPRITE_PORTRAITS = {
  hero: "portraits/hero.png",
  hero_sect: "portraits/hero_sect.png",
  gqh: "portraits/gqh.png",
  qx: "portraits/qx.png",
  lsn: "portraits/lsn.png",
  ycs: "portraits/ycs.png",
  jsh: "portraits/jsh.png",
  ys: "portraits/ys.png",
  ql: "portraits/ql.png",
  sm: "portraits/sm.png",
  ay: "portraits/ay.png",
  sxc: "portraits/sxc.png",
  wxz: "portraits/wxz.png",
  han: "portraits/han.png",
  zdc: "portraits/zdc.png",
  swl: "portraits/swl.png",
  hsl: "portraits/hsl.png",
  sy: "portraits/sy.png",
  wsx: "portraits/wsx.png",
  msz: "portraits/msz.png",
  wts: "portraits/wts.png",
  zzs: "portraits/zzs.png",
  gl: "portraits/gl.png",
  lxc: "portraits/lxc.png",
  boss: "portraits/boss.png",
  chzr: "portraits/chzr.png",
  dsou: "portraits/dsou.png",
  jxm: "portraits/jxm.png",
  lzw: "portraits/lzw.png",
  jwy: "portraits/jwy.png",
  scr: "portraits/scr.png",
  syq: "portraits/syq.png",
  qgs: "portraits/qgs.png",
  lpp: "portraits/lpp.png",
  dyq: "portraits/dyq.png",
  agu: "portraits/agu.png",
  hc: "portraits/hc.png",
  zfy: "portraits/zfy.png",
  licang: "portraits/licang.png",
  blood_lord: "portraits/blood_lord.png"
};
export const portraitUrl = (kind) => SPRITE_PORTRAITS[kind] || null;

const N = 56;                     // 3D 兜底头像边长（游戏像素）
const cache3d = new Map();
const spriteCache = new Map();
let scene = null, cam = null, rt = null, buf = null;

function loadSprite(kind) {
  if (spriteCache.has(kind)) return spriteCache.get(kind);
  const url = SPRITE_PORTRAITS[kind];
  if (!url) return null;
  const img = new Image();
  const entry = {
    sprite: true, kind, url, img, ready: false, failed: false, listeners: [],
    onReady(fn) { if (this.ready || this.failed) fn(this); else this.listeners.push(fn); }
  };
  const flush = () => { const list = entry.listeners.splice(0); for (const fn of list) fn(entry); };
  img.onload = () => { entry.ready = true; flush(); };
  img.onerror = () => { entry.failed = true; flush(); };
  img.decoding = "async";
  img.src = url;
  spriteCache.set(kind, entry);
  return entry;
}

// 启动时静默预载立绘，进入对话时零闪烁秒显
if (typeof Image !== "undefined") for (const k in SPRITE_PORTRAITS) loadSprite(k);

function setup() {
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff4e0, 0x6a5a4a, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(-1.2, 2, 2.4); scene.add(sun);
  cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
  rt = new THREE.WebGLRenderTarget(N, N, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  buf = new Uint8Array(N * N * 4);
}
const toSRGB = (v) => { const c = v / 255; return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)); };

function snap(renderer) {
  const prevRT = renderer.getRenderTarget(), prevC = renderer.getClearColor(new THREE.Color()), prevA = renderer.getClearAlpha();
  renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, cam);
  renderer.readRenderTargetPixels(rt, 0, 0, N, N, buf);
  renderer.setRenderTarget(prevRT); renderer.setClearColor(prevC, prevA);
  const cv = document.createElement("canvas"); cv.width = cv.height = N;
  const ctx = cv.getContext("2d"), img = ctx.createImageData(N, N), d = img.data;
  const op = (x, y) => x >= 0 && y >= 0 && x < N && y < N && buf[((N - 1 - y) * N + x) * 4 + 3] > 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const s = ((N - 1 - y) * N + x) * 4, o = (y * N + x) * 4;      // 读回的像素是上下颠倒的
    if (buf[s + 3] > 0) { d[o] = toSRGB(buf[s]); d[o + 1] = toSRGB(buf[s + 1]); d[o + 2] = toSRGB(buf[s + 2]); d[o + 3] = 255; }
    else if (op(x - 1, y) || op(x + 1, y) || op(x, y - 1) || op(x, y + 1)) { d[o] = 0x1c; d[o + 1] = 0x18; d[o + 2] = 0x16; d[o + 3] = 255; }   // 外描边
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}

function render3D(renderer, kind) {
  if (cache3d.has(kind)) return cache3d.get(kind);
  let out = null;
  try {
    if (!scene) setup();
    const a = makeHumanoid(kind, { noRig: true }); // 头像沿用 Q 版取景，真 3D 骨骼只用于场景实机
    if (a.weapon) a.weapon.visible = false;
    a.root.rotation.y = 0.42;                 // 微侧向右（朝对话文字一侧）
    scene.add(a.root);
    animateHumanoid(a, 0, { speed: 0 });
    a.armL.rotation.set(0, 0, -0.08); a.armR.rotation.set(0, 0, 0.08); a.foreL.rotation.set(-0.2, 0, 0); a.foreR.rotation.set(-0.2, 0, 0);
    a.head.rotation.set(0.04, -0.12, 0); a.chest.rotation.set(0, 0, 0); a.body.rotation.set(0, 0, 0); a.body.position.y = 0;
    a.root.updateMatrixWorld(true);
    const hp = new THREE.Vector3(0, 0.21, 0); a.head.localToWorld(hp);
    const s = a.scale, half = 0.41 * s;
    cam.left = -half; cam.right = half; cam.top = half; cam.bottom = -half; cam.updateProjectionMatrix();
    cam.position.set(hp.x, hp.y + 0.45 * s, hp.z + 4); cam.lookAt(hp.x, hp.y - 0.03 * s, hp.z); cam.updateMatrixWorld();
    const frame = (eye, mouth) => { if (a.eyes) a.eyes.scale.y = eye; a.mouth.scale.y = 1 + mouth * 1.8; a.root.updateMatrixWorld(true); return snap(renderer); };
    out = { idle: frame(1, 0), talk: frame(1, 0.8), blink: frame(0.12, 0) };
    scene.remove(a.root);
    disposeTree(a.root);
  } catch (e) { console.warn("头像渲染失败", kind, e); out = null; }
  cache3d.set(kind, out);
  return out;
}

/** 取某外观的头像：有透明立绘返回 { sprite: true, img, ready, failed, onReady, fallback }，否则返回 3D 三帧 { idle, talk, blink } */
export function portrait(renderer, kind) {
  const sp = loadSprite(kind);
  if (sp && !sp.failed) {
    return {
      sprite: true, kind, img: sp.img,
      get ready() { return sp.ready; },
      get failed() { return sp.failed; },
      onReady: (fn) => sp.onReady(fn),
      fallback: () => render3D(renderer, kind)
    };
  }
  return render3D(renderer, kind);
}
