// v2.1 风格化 3D 东方古建资产加载桥：直连火影赛璐璐 animeMaterial 与屏幕自适应轻墨线 addAnimeOutline（零改碰撞盒、零 GPU 泄漏）
import { THREE, getGfxStyle } from "./gfx.js";
import { animeMaterial, addAnimeOutline } from "./anime-shader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { xhrArrayBuffer } from "./rig3d.js";

export const TOWN_PROPS_URL = "./models/props-town.glb";
const PACKS = {};

function getPack(url) {
  return PACKS[url] || (PACKS[url] = { url, state: "idle", parts: null, waiters: [], error: "" });
}

/** 转为与角色 100% 同一画风的三阶火影赛璐璐材质（完整保留手绘 UV 贴图，并标 sharedMat 保证切图零泄漏） */
function toCelPropMat(orig) {
  // 注意：Three.js GLTFLoader 默认 emissiveIntensity=1（即使 emissive 为黑），只能以材质名判定发光灯芯！
  const isGlow = !!orig && (orig.name || "").includes("lantern_glow");
  if (isGlow) {
    const m = new THREE.MeshBasicMaterial({ color: 0xffc864 });
    m.name = "lantern_glow";
    m.userData.sharedMat = true;
    return m;
  }
  const src = orig || { color: new THREE.Color(0xdddddd) };
  if (src.map) {
    src.map.colorSpace = THREE.SRGBColorSpace;
    src.map.wrapS = src.map.wrapT = THREE.RepeatWrapping;
    src.map.needsUpdate = true;
  }
  const col = src.color ? src.color.getHex() : 0xffffff;
  const m = animeMaterial(src, col, orig?.name || "prop");
  m.userData.sharedMat = true;
  return m;
}

/** 预加载并解析青云镇风格化古建 GLB 包（全局只解析一次，全部几何与材质常驻共享，零泄漏） */
export function loadTownPropsPack(url = TOWN_PROPS_URL) {
  const pk = getPack(url);
  if (pk.state === "ready") return Promise.resolve(pk.parts);
  if (pk.state === "loading") return new Promise((res, rej) => pk.waiters.push([res, rej]));
  pk.state = "loading";
  return new Promise((res, rej) => {
    pk.waiters.push([res, rej]);
    xhrArrayBuffer(url)
      .then((buf) => new Promise((ok, bad) => new GLTFLoader().parse(buf, "", ok, bad)))
      .then((gltf) => {
        const parts = {};
        const matCache = new Map();
        const wrapMat = (m) => {
          if (!m) return toCelPropMat(null);
          if (!matCache.has(m)) matCache.set(m, toCelPropMat(m));
          return matCache.get(m);
        };
        gltf.scene.updateMatrixWorld(true);
        for (const ch of gltf.scene.children) {
          if (!ch.name || !ch.name.startsWith("Prop_")) continue;
          const proto = new THREE.Group();
          proto.name = ch.name;
          ch.traverse((o) => {
            if (!o.isMesh) return;
            const geo = o.geometry;
            geo.userData.sharedGeo = true;
            const mat = Array.isArray(o.material) ? o.material.map(wrapMat) : wrapMat(o.material);
            const mesh = new THREE.Mesh(geo, mat);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mesh.userData.sharedGeo = true;
            mesh.userData.sharedMat = true;
            proto.add(mesh);
            // 与角色完全同源的屏幕自适应轻墨黑外轮廓描边（不描发光灯芯）
            if (!Array.isArray(mat) && !mat.isMeshBasicMaterial) {
              addAnimeOutline(mesh, "prop");
            }
          });
          parts[ch.name] = proto;
        }
        pk.parts = parts;
        pk.state = "ready";
        for (const [ok] of pk.waiters.splice(0)) ok(parts);
      })
      .catch((e) => {
        pk.state = "failed";
        pk.error = String((e && e.message) || e);
        for (const [, bad] of pk.waiters.splice(0)) bad(e);
      });
  });
}

/** 实例化单个古建模型（同步或异步挂载到目标地图 Group；共享全部几何/材质，切图零泄漏） */
export function mountProp(parentGroup, partName, x, y, z, { ry = 0, scale = 1 } = {}) {
  if (getGfxStyle() !== "hd") return null;
  const holder = new THREE.Group();
  holder.name = "inst_" + partName;
  holder.position.set(x, y, z);
  holder.rotation.y = ry;
  if (Array.isArray(scale)) holder.scale.set(scale[0], scale[1], scale[2]);
  else holder.scale.setScalar(scale);
  parentGroup.add(holder);

  const attach = (parts) => {
    if (!holder.parent || !parts || !parts[partName]) return;
    holder.add(parts[partName].clone(true));
  };
  const pk = getPack(TOWN_PROPS_URL);
  if (pk.state === "ready") attach(pk.parts);
  else loadTownPropsPack().then(attach).catch(() => {});
  return holder;
}
