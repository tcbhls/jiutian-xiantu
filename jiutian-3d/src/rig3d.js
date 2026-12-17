// v2.0 真 3D 骨骼换装角色运行时（类王者荣耀高清风格化蒙皮角色）
// - 资产：Blender 5.3 无头导出的 assets/models/rig-hero.glb（30 骨统一母骨架 + 模块化换装部件 + 8 条 60fps 动画）
// - 加载：Android WebView file:// 下禁止 fetch，统一走 XMLHttpRequest(arraybuffer，接受 status 200/0) + GLTFLoader.parse
// - 克隆：SkeletonUtils.clone 后把全部部件重绑到同一副母骨架（单骨骼纹理、单 AnimationMixer 驱动全部换装件）
// - 动作：Blender 动画层（待机/走/跑/闪/御剑/打坐/受击/倒地）+ actor-motions.js 程序化武打层按骨骼组 0.08s 交叉混合
// - 挂点：程序化骨架上的武器/剑鞘/葫芦/剑匣/耳针等全部"世界对齐"转挂到骨骼插槽，战斗时武器严丝合缝握于 HandR 随骨骼挥砍
import { THREE, getGfxStyle, LAYER_FX, onTreeDispose, parsePack } from "./gfx.js";
import { animeMaterial, addAnimeOutline, batchRigMeshes } from "./anime-shader.js";
export { xhrArrayBuffer, loadPropPack } from "./gfx.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";

export const RIG_URL = "./models/rig-hero.glb";
/** 已有外观名录供预览与检查使用；不再当作白名单，后续章节新增人形也走同一母骨架。 */
export const RIG_KINDS = {
  hero: 1, hero_sect: 1, lsn: 1, swl: 1, zdc: 1, wxz: 1, zzs: 1, ycs: 1, han: 1, bandit: 1, archer: 1, boss: 1,
  lxc: 1, ys: 1, gqh: 1, ql: 1, gl: 1, qx: 1, sm: 1, jsh: 1, sy: 1, dm: 1, df: 1, puppet: 1, ironpuppet: 1,
  shadow: 1, puppetking: 1, tideboss: 1, xinmo: 1, ysr: 1, wts: 1, hsl: 1, wth: 1, hss: 1, wsx: 1, msz: 1, ay: 1, sxc: 1,
  jwy: 1, chzr: 1, dsou: 1, jxm: 1, lzw: 1, scout_blood: 1, tianji_enf: 1, heisha_hunter: 1, siren_gen: 1,
  syq: 1, qgs: 1, lpp: 1, dyq: 1, agu: 1, hc: 1, zfy: 1, licang: 1, blood_lord: 1
};
// 优先同名专用部件；旧版 GLB 中以低髻避开帽檐，配合既有斗笠、道冠、战盔和发带。
const HAIR = {
  wood_bun: "lowbun", iron_bun: "lowbun", updo: "lowbun", kerchief: "lowbun", scholar: "topknot",
  helmet: "lowbun", hat: "lowbun", straw_hat: "lowbun", merchant_cap: "lowbun", turban: "lowbun",
  bandana: "topknot", hood: "loose", siren_crown: "long"
};
const HEADWEAR = {
  hat: "P_head_drunk", straw_hat: "P_head_drunk", helmet: "P_head_duanyue", scholar: "P_head_wuya",
  bandana: "P_head_h_cloth", kerchief: "P_head_h_cloth", siren_crown: "P_head_longhun"
};
// 只补套装数据中刻意留给混搭的外观位，不修改存档、数值或套装件数。
const SUIT_CROWNS = { P_a_qingming: "P_head_qingming", P_a_zhenhai: "P_head_zhenhai" };

const STORES = {};
const store = (url) => STORES[url] || (STORES[url] = { url, state: "idle", gltf: null, rest: null, clips: null, waiters: [], error: "" });
const tpl = store("./models/rig-hero.glb");
const stats = { loads: 0, attached: 0, live: 0, errors: 0 };
export function rigStats() { return { ...stats, state: tpl.state, error: tpl.error }; }

/** 加载并解析母骨架模板（每个 GLB 全局只解析一次；默认人形母骨架，妖兽传 BEAST_URL） */
export function loadRigTemplate(url = RIG_URL) {
  const tpl = store(url);
  if (tpl.state === "ready") return Promise.resolve(tpl);
  if (tpl.state === "loading") return new Promise((res, rej) => tpl.waiters.push([res, rej]));
  tpl.state = "loading"; stats.loads++;
  return new Promise((res, rej) => {
    tpl.waiters.push([res, rej]);
    parsePack(url).then((gltf) => {
      tpl.gltf = gltf;
      tpl.clips = {};
      for (const c of gltf.animations) {
        // 只保留旋转与 Hips 位移轨道，剔除导出器附带的恒定缩放/位移，减少每帧插值量
        c.tracks = c.tracks.filter((t) => t.name.endsWith(".quaternion") || t.name === "Hips.position");
        tpl.clips[c.name] = c;
      }
      gltf.scene.updateMatrixWorld(true);
      const rest = {};
      gltf.scene.traverse((o) => {
        if (o.isBone) rest[o.name] = { C: o.getWorldQuaternion(new THREE.Quaternion()), P: o.getWorldPosition(new THREE.Vector3()) };
        if (o.isMesh) {
          o.geometry.userData.sharedGeo = true;
          // 在模板首次上传前只设一次。斜视脸颊与袖口时保留沿短轴的纹理分辨率。
          const m = o.material;
          if (m.map && m.userData.flowAtlas === 23) m.map.anisotropy = 2;
        }
      });
      tpl.rest = rest;
      tpl.partMap = indexParts(gltf.scene);
      tpl.state = "ready";
      for (const [ok] of tpl.waiters.splice(0)) ok(tpl);
    }).catch((e) => {
      tpl.state = "failed"; tpl.error = String(e && e.message || e); stats.errors++;
      for (const [, bad] of tpl.waiters.splice(0)) bad(e);
    });
  });
}

// 贴图和透明度沿用原始 GLB；仅无图图元使用角色染色，图集的调色板只标识明暗模型。
function rigMat(source, color, role, rig, palette) {
  const m = animeMaterial(source, palette ? 0xffffff : color, role, rig.rim, palette, rig.hairBandY);
  if (!m.map && /^(robe|robe2|cape)$/.test(role)) m.side = THREE.DoubleSide;
  if (rig.L.ghost) { m.transparent = true; m.opacity *= .62; m.depthWrite = false; }
  return m;
}

const SKIN = 0xf3cfa8, INK = 0x1c1816, WHITE = 0xfbf7ee, GOLD = 0xcaa23a, BLUSH = 0xf2a08e;
function darken(hex, k) { const c = new THREE.Color(hex); c.multiplyScalar(k); return c.getHex(); }
/** 配色角色 → LOOKS 外观色（换装 = 部件切换 + 实时重着色） */
export function roleColor(role, L) {
  switch (role) {
    case "face": case "skin": return L.skin ?? SKIN;
    case "hair": return L.hair ?? 0x23201e;
    case "robe": return L.robe ?? 0xf2f0ea;
    case "robe2": return L.robe2 ?? 0x4a7fb5;
    case "sash": return L.sash ?? 0x2f5f8f;
    case "pants": case "pants_hi": return L.pants ?? darken(L.robe2 ?? 0x4a7fb5, 0.62);
    case "boots": return L.boots ?? 0x2a2420;
    case "inner": return L.inner ?? WHITE;
    case "eye": return L.eyeCol ?? INK;
    case "white": return 0xffffff;
    case "gold": return L.trimGold ?? GOLD;
    case "trim": return L.armorTrim ?? (L.armorKind === "royal" ? GOLD : 0x8c6a3a);
    case "blush": return BLUSH;
    case "mouth": return 0xb4504a;
    case "ribbon":
      if (L.ribbon != null) return L.ribbon;
      if (L.style !== "bandana" && L.style !== "kerchief") return L.robe2 ?? 0x4a7fb5;
    case "bandana": case "kerchief": return L.mask || L.sash || L.robe2 || 0x8a2f25;
    case "hood": return L.hoodCol ?? L.robe ?? 0x3f4a2e;
    case "hat": case "straw": return 0xc8a868;
    case "mask": return L.mask || L.sash || 0x34232b;
    case "blindfold": return 0x3a342c;
    case "eyepatch": return 0x1e1a1c;
    case "armor": return L.armor ?? 0x6f7780;
    case "cape": return L.cape ?? 0x2f3a6a;
    case "sole": return 0xf2ede0;
    case "crown": return L.crown ?? L.ribbon ?? GOLD;
    case "beard": case "mustache": return L.beard || L.mustache || L.hair || 0xe0dcd4;
    case "apron": return L.apron ?? 0xf2e6cc;
    case "fix_f2f0ea": return L.mask || (L.puppet && L.skin) || 0xf2f0ea;
    default: return role.startsWith("fix_") ? parseInt(role.slice(4), 16) : 0xffffff;
  }
}

// GLTFLoader 会把多材质槽拆成同名前缀的子网格。只登记最外层，整模的子网格不能再被摘走。
function indexParts(root) {
  const parts = Object.create(null);
  function visit(o) {
    if (/^P_(?:body$|[a-z]+_)/.test(o.name)) parts[o.name] = o;
    else for (const child of o.children) visit(child);
  }
  visit(root);
  return parts;
}

// 只克隆选中槽及公共骨架，未选中的高分辨率整模不参与实例化。
function cloneSelection(T, selected) {
  const detached = [];
  try {
    for (const [key, part] of Object.entries(T.partMap)) {
      if (selected.includes(key)) continue;
      detached.push([part, part.parent]);
      part.removeFromParent();
    }
    return SkeletonUtils.clone(T.gltf.scene);
  } finally {
    for (const [part, parent] of detached) parent.add(part);
  }
}

// 四个防具槽独立于武器和法宝。早期散件没有 meshKey，靠外观区分门服、染色袍和皮甲。
function defaultOutfit(L, kind) {
  return (!L.meshHead || L.meshHead === "P_head_h_cloth") &&
    (!L.meshLegs || L.meshLegs === "P_legs_l_cloth") &&
    (!L.meshFeet || L.meshFeet === "P_feet_f_cloth") &&
    (!L.meshA || L.meshA === "P_a_cloth") && !L.armor && !L.cape &&
    (L.robe == null || L.robe === (kind === "hero_sect" ? 0xeef3f5 : 0xf2f0ea));
}

/** 专属整模与拼装部件互斥；缺件时仍逐槽回落，不吞掉武器和法宝。 */
export function partsForLook(L, has = null, hero = true, kind = hero ? "hero" : null, atlasVersion = 0) {
  const ok = (k) => !!k && (!has || has.has(k));
  if (has && kind && (!hero || defaultOutfit(L,kind))) {
    const boss = L.special === "kugu" ? "kugu_gen" : kind === "ironpuppet" && L.weapon === "blades" ? "yanmo_boss" : null;
    const whole = "P_char_" + (boss && ok("P_char_" + boss) ? boss : kind);
    if (ok(whole)) return { parts: [whole], whole };
  }
  const long = L.skirt !== "mid" && L.skirt !== "none";
  const autoA = L.armor ? (long ? "P_a_long_armor" : "P_a_mid_armor") : (long ? (L.sleeve === "narrow" ? "P_a_long_armor" : "P_a_long_wide") : "P_a_mid_narrow");
  const pick = (...keys) => keys.find(ok);
  const style = L.style || "bun";
  // 主角的束发玉冠和丸子头属于同一个头冠槽；齐天等整冠只共用底发壳。
  const autoHead = hero && has && (!L.meshHead || L.meshHead === "P_head_h_cloth") && SUIT_CROWNS[L.meshA];
  const autoFeet = hero && has && (!L.meshFeet || L.meshFeet === "P_feet_f_cloth") && L.meshA === "P_a_bihai" && "P_feet_bihai";
  const hat = pick(autoHead, L.meshHead, hero && "P_head_h_cloth", has && "P_head_" + style, HEADWEAR[style]);
  const low = hat === "P_head_drunk" || hat === "P_head_duanyue";
  const hair = style === "none" || style === "bald" ? pick(has && "P_hair_" + style)
    : pick(L.meshHair, has && !low && "P_hair_" + style,
      "P_hair_" + (low ? "lowbun" : HAIR[style] || style), "P_hair_bun");
  const parts = [pick("P_body_base", "P_body"), hair, hat, pick(L.meshA, autoA, "P_a_long_wide"),
    pick(L.meshLegs, "P_legs_l_cloth"), pick(autoFeet, L.meshFeet, "P_feet_f_cloth")].filter(Boolean);
  const add = (...keys) => { const part = pick(...keys); if (part && !parts.includes(part)) parts.push(part); };
  // 新版龙魂、血莲的披风已随衣甲蒙皮；旧包与明确指定的独立披风仍走原槽。
  const sewnCape = atlasVersion === 23 && (L.meshA === "P_a_longhun" || L.meshA === "P_a_xuelian");
  if (L.cape) add(L.meshCape, !sewnCape && "P_cape_default");
  if (L.apron) add("P_extra_apron");
  if (L.fullBeard) add("P_beard_full", "P_beard_long");
  else if (L.beard) add("P_beard_long", "P_beard_full");
  else if (L.mustache) add("P_beard_mustache");
  else if (L.stubble) add(has && "P_beard_stubble");
  if (L.puppet) add(has && "P_head_puppet", "P_head_ghost");
  else if (L.mask) add(has && "P_extra_mask", has && "P_head_mask", "P_head_ghost");
  if (L.blind) add(has && "P_extra_blindfold", has && "P_head_blindfold");
  if (L.eyepatch) add(has && "P_extra_eyepatch", has && "P_head_eyepatch");
  if (L.smithGear) add(has && "P_extra_goggles");
  return { parts, long, armorless: !L.armor && L.sleeve === "narrow" && long };
}

/* ---------- 以母骨架的实际绑定点为基准；不把旧成人比例的绝对坐标带到 Q 版骨架 ---------- */
const SOCKETS = {
  pelvis:"Hips", chest:"Chest", head:"Head", cape:"Cape1",
  armL:"UpperArmL", armR:"UpperArmR", foreL:"ForearmL", foreR:"ForearmR",
  legL:"ThighL", legR:"ThighR", shinL:"ShinL", shinR:"ShinR"
};
function proportions(rest) {
  const span = rest.UpperArmL.P.distanceTo(rest.UpperArmR.P);
  const trunk = rest.Head.P.distanceTo(rest.Hips.P);
  // 肩宽相对躯干越大，武器越接近 1.25 倍；手臂长度另算，不把大头算进握点偏移。
  const weapon = THREE.MathUtils.clamp(1.14 + .08 * span / Math.max(.01,trunk), 1.18, 1.25);
  return { weapon, span, width:THREE.MathUtils.clamp(span / .336, .65, 1.8) };
}
/** 逐类兵刃校准表：grip = 握持点相对拳心微调（世界对齐帧，米），back = 背负时从握持点到兵刃中点的回缩长度 */
export const WEAPON_CALIB = {
  sword: { grip: [0, 0, 0] }, saber: { grip: [0, -0.004, 0.006] }, greatsaber: { grip: [0, -0.01, 0.008] },
  blades: { grip: [0, 0, 0.004] }, whisk: { grip: [0, 0.004, 0] }, bow: { grip: [0, 0, 0] },
  mage_staff: { grip: [0, 0, 0], back: 0.40 }, staff: { grip: [0, 0, 0], back: 0.40 },
  spear: { grip: [0, 0, 0], back: 0.55 }, trident: { grip: [0, 0, 0], back: 0.55 }, ruyi: { grip: [0, 0, 0], back: 0.27 }
};

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _v = new THREE.Vector3();
const _pw = new THREE.Quaternion();

/** 为人形角色挂接真 3D 骨骼模型；模板未就绪时先保留 Q 版程序化身体，就绪后无缝替换 */
export function attachRig3D(A, L, bodyMeshes) {
  if (getGfxStyle() !== "hd") return null;
  const rig = A.rig = { ready: false, A, L, bodyMeshes, disposed: false };
  onTreeDispose(A.root, () => disposeRig(A));
  const go = () => { if (!rig.disposed && A.root) buildRig(rig); };
  if (tpl.state === "ready") go();
  else loadRigTemplate().then(go, () => {
    if (!rig.disposed) { A.body.visible = true; delete A.onRigReady; }
  });
  return rig;
}

function buildRig(rig) {
  const { A, L, bodyMeshes } = rig;
  rig.isHero = A.kind === "hero" || A.kind === "hero_sect";
  const available = new Set(Object.keys(tpl.partMap));
  const atlas = tpl.partMap[L.meshA]?.getObjectByProperty("isSkinnedMesh", true)?.material.userData.flowAtlas;
  let sel = partsForLook(L, available, rig.isHero, A.kind, atlas);
  if (sel.whole && !tpl.partMap[sel.whole].getObjectByProperty("isSkinnedMesh", true)) {
    available.delete(sel.whole); // 美工预留的空槽不能盖住有效拼装体
    sel = partsForLook(L, available, rig.isHero, A.kind, atlas);
  }
  rig.sel = sel;
  const root = cloneSelection(tpl,sel.parts);
  root.updateMatrixWorld(true);
  root.name = "rig3d";
  root.userData.isRig3D = true;
  const bones = {};
  root.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  const parts = indexParts(root);
  const headY = tpl.rest.Head.P.y, hairY = tpl.rest.HairRoot?.P.y;
  rig.hairBandY = hairY > headY ? hairY : headY + (headY - tpl.rest.Neck.P.y) * 2;
  // 统一母骨架：所有部件重绑到同一 Skeleton（单骨骼纹理 + 单次矩阵更新）
  let master = null;
  const mats = {}, meshes = [], entries = [], hidden = [];
  rig.rim = { c: { value: new THREE.Color(0xfff2d8) }, b: { value: 1 } };
  root.traverse(o => {
    if (!o.isSkinnedMesh) return;
    const role = o.material.name || "robe";
    if (role === "pants_hi" && sel.long) { hidden.push(o); return; }
    if (!master) master = o.skeleton;
    entries.push({ mesh:o, role, color:roleColor(role,L) });
  });
  for (const o of hidden) o.removeFromParent();
  const materials = new Map();
  batchRigMeshes(entries, rig, ({mesh:o, color}, role, palette) => {
    if (o.skeleton !== master) o.bind(master, o.bindMatrix);
    const key = o.material.uuid + ":" + role + ":" + color;
    let m = palette ? null : materials.get(key);
    if (!m) {
      m = rigMat(o.material, color, role, rig, palette);
      if (!palette) materials.set(key, m);
      mats[mats[role] ? role + "_" + m.id : role] = m;
    }
    o.material = m;
    o.frustumCulled = !rig.isHero;
    o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0,1,0), 2.5);
    o.castShadow = !m.transparent; o.receiveShadow = false;
    o.userData.sharedGeo = o.userData.rigMesh = true;
    o.userData.sil = !m.transparent && !m.alphaTest && (!!sel.whole || /^(body|robe|robe2|skin|face|hair|armor|boots|pants|pants_hi|cape)$/.test(role));
    addAnimeOutline(o);
    meshes.push(o);
  });
  Object.assign(rig,{ root, bones, parts, mats, meshes, skeleton:master });
  // 骨骼静止世界朝向（模型空间），用于程序化姿态无损重定向：local = inv(parentWorld)·J·C
  rig.C = {}; for (const n in bones) rig.C[n] = tpl.rest[n].C;
  rig.order = []; // 自顶向下骨骼顺序
  const visit = (b) => { rig.order.push(b); for (const c of b.children) if (c.isBone) visit(c); };
  visit(bones.Root);
  rig.mixer = new THREE.AnimationMixer(root);
  rig.actions = {};
  for (const n in tpl.clips) {
    const act = rig.mixer.clipAction(tpl.clips[n]);
    if (n === "Death" || n === "Hit") { act.setLoop(THREE.LoopOnce); act.clampWhenFinished = true; }
    act.enabled = true; act.setEffectiveWeight(n === "Idle" ? 1 : 0); act.play();
    rig.actions[n] = act;
  }
  rig.w = { Idle: 1 };
  rig.wUp = 0; rig.wLeft = 0; rig.wLow = 0; rig.wSpine = 0; rig.wHead = 0;
  rig.prevX = null; rig.prevZ = null; rig.speed = 0; rig.deadPlayed = false; rig.hitT = 0;
  rig.emi = new THREE.Color(0, 0, 0);

  // 插槽：世界对齐（socket 世界朝向 = 程序化关节世界朝向）
  root.updateMatrixWorld(true);
  const rest = tpl.rest, size = proportions(rest);
  // 龙魂原件已长 1.86m；保留本身比例，不再叠加为短剑设计的肩宽放大。
  if (L.special === "longhun") size.weapon = 1;
  rig.weaponScale = size.weapon;
  const mkSocket = (boneName, anchor = boneName, scale = 1) => {
    const b = bones[boneName], s = new THREE.Group();
    s.name = "sock_" + boneName;
    // 用绑定阶段的模型坐标，在世界对齐帧内转为骨骼局部坐标。握点跟手，而非跟躯干。
    s.position.copy(b.worldToLocal(_v.copy(rest[anchor].P)));
    s.quaternion.copy(rig.C[boneName]).invert();
    s.scale.setScalar(scale);
    b.add(s);
    return s;
  };
  rig.sockets = {};
  // 悬浮法宝按 Q 版腰线校准，保留其独立的自转、环光、上下浮动与随身轨迹。
  const relic = A.relic;
  if (relic?.g.parent === A.body && !L.cityRelic) {
    const p = relic.g.position;
    rig.relicY = p.y;
    relic.g.scale.setScalar(.63);
    p.x = (Math.sign(p.x) || -1) * .57;
    p.z = -.04;
    p.y = .50;
  }
  // 整模已包含眼罩、风镜和帽饰，通知旧外观清理回调不要再叠加程序化替代件。
  A.onRigReady?.(sel.whole ? { parts:["P_extra_blindfold","P_extra_eyepatch","P_extra_goggles","P_head_merchant_cap","P_head_turban"] } : sel);
  const tracked = new Set(bodyMeshes);
  const isBodyOnly = (o) => {
    let any = false, foreign = false;
    o.traverse((c) => { if (c.isMesh) { if (tracked.has(c)) any = true; else foreign = true; } });
    return any && !foreign;
  };
  const procJoints = new Set();
  for (const k in SOCKETS) if (A[k]) procJoints.add(A[k]);
  const handL = A.handL || null, handR = A.handR || null;
  // 双手：整个手部关节转挂到 HandL/HandR 插槽（武器、左手剑诀灵芒、副剑一并跟随）
  for (const side of ["L", "R"]) {
    const hand = side === "R" ? handR : handL;
    if (!hand) continue;
    const bn = "Hand" + side, grip = "WeaponSocket" + side;
    const s = rig.sockets["hand" + side] = mkSocket(bn, rest[grip] ? grip : bn, size.weapon);
    s.add(hand); hand.position.set(0, 0, 0); hand.quaternion.identity();
    const cal = side === "R" && WEAPON_CALIB[L.weapon];
    if (cal && L.special !== "xuelian" && L.special !== "duanyue") hand.position.fromArray(cal.grip);
  }
  // 其余关节：仅转挂"非身体"附件（剑鞘/刀鞘/葫芦/剑匣/耳针/拳铠前臂），身体体素原地隐藏
  for (const k in SOCKETS) {
    const j = A[k];
    if (!j) continue;
    const kids = j.children.slice();
    let s = null;
    for (const c of kids) {
      if (procJoints.has(c) || c === handR || c === handL) continue;
      if (c.isMesh && tracked.has(c)) continue;
      if (!c.isMesh && isBodyOnly(c)) continue;
      if (!c.isMesh && c.children.length === 0) continue;
      if (!s) s = rig.sockets[k] = mkSocket(SOCKETS[k]);
      s.add(c);
    }
  }
  // 背、腰挂点均直接取绑定骨。缩放只加在插槽，避免覆盖武打层逐帧的伸缩和收拔动画。
  const backAnchor = rest.BackSocket ? "BackSocket" : "Chest";
  const backSocket = () => rig.backSock ||= mkSocket(backAnchor, backAnchor, size.weapon);
  rig.backClearance = (L.cape ? .12 : .06) * size.width;
  if (A.sheath && L.weapon === "sword") {
    const waist = rest.WaistSocketL ? "WaistSocketL" : "Hips";
    // 鞘口在腰封，鞘身沿左侧衣摆向下。以腰高限制 0.59m 的鞘尾，不再复用长兵缩放。
    const length = THREE.MathUtils.clamp(rest[waist].P.y * .84, .25, .49);
    const s = rig.sockets.pelvis = mkSocket(waist);
    s.add(A.sheath);
    A.sheath.scale.set(.64 * size.width, .64 * size.width, length / .59);
    A.sheath.position.set(waist === "Hips" ? -.56 * size.span : -.009 * size.width, 0, .024);
    A.sheath.rotation.set(-.97, .085, -.15);
  } else if (A.sheath) {
    backSocket().add(A.sheath);
    A.sheath.position.set(.30 * size.span, 0, -rig.backClearance);
  }
  if (A.gourd) {
    const waist = rest.WaistSocketR ? "WaistSocketR" : "Hips";
    const s = rig.sockets.waistR = mkSocket(waist, waist, size.weapon);
    s.add(A.gourd);
    A.gourd.position.set(waist === "Hips" ? .56 * size.span : .03 * size.width, 0, -.03);
    A.gourd.scale.setScalar(.72);
    A.gourd.userData.baseRot = [.08,.35,.22];
  }
  if (A.swordBoxObj) {
    const b = A.swordBoxObj.box;
    backSocket().add(b);
    b.position.set(0, 0, -rig.backClearance - .04);
    b.rotation.set(.06, 0, .08); b.scale.setScalar(.7);
  }
  for (const side of ["L", "R"]) {
    const s = rig.sockets["fore" + side];
    if (!s) continue;
    const grip = rest["WeaponSocket" + side];
    if (L.special === "zhenhai" && grip) {
      // 拳铠原模拳心 (0,-.242,.022)，旧直臂缩放会让拳面向内偏近 6cm。
      // 以手骨而非肘骨作父节点，沿腕轴定向；腕部旋转时拳套仍包住掌心。
      const hand = bones["Hand" + side], d = grip.P.clone().sub(rest["Forearm" + side].P);
      hand.add(s);
      s.position.copy(hand.worldToLocal(_v.copy(grip.P)));
      s.quaternion.copy(rig.C[hand.name]).invert();
      s.rotateZ(Math.atan2(d.x, -d.y));
      s.translateY(.242);
      s.translateZ(-.022);
      continue;
    }
    const length = rest["Forearm" + side].P.distanceTo(rest["Hand" + side].P);
    s.scale.set(.74 * size.weapon, length / .235, .74 * size.weapon);
  }
  // 脱战背负：灵杖/长枪/三叉戟/1~5 阶金箍棒斜背背脊（六阶保留耳际金针）
  const W0 = L.weapon;
  rig.backStow = !!A.weapon && (W0 === "mage_staff" || W0 === "spear" || W0 === "trident" || W0 === "staff" || (W0 === "ruyi" && (L.rodStage || 1) <= 5));
  if (rig.backStow) {
    rig.weaponHome = A.weapon.parent;
    backSocket();
    // 兵器以握点为原点，杖尾和枪尖长度并不对称。只在装配时测实体，不把光效算进长度。
    const geo = A.weapon.children.find(c => c.isMesh && c.layers.isEnabled(0))?.geometry;
    if (geo && !geo.boundingBox) geo.computeBoundingBox();
    const bounds = geo?.boundingBox;
    const center = bounds && !bounds.isEmpty() ? (bounds.max.z + bounds.min.z) * .5 : WEAPON_CALIB[W0]?.back ?? .35;
    const half = bounds ? (bounds.max.z - bounds.min.z) * .5 : 0;
    const rise = THREE.MathUtils.clamp((rest[backAnchor].P.y - .14) / Math.max(.01, half * size.weapon), .12, .78);
    const direction = new THREE.Vector3(-Math.sqrt(1 - rise * rise), rise, -.045).normalize();
    rig.backRotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1), direction);
    rig.backOffset = direction.multiplyScalar(-center);
    // 普通斜背棍贴近肩胛；披风与齐天背绦留足摆动间隙。
    rig.backOffset.z -= W0 === "ruyi" && !L.cape && L.meshA !== "P_a_dasheng" ? .02 * size.width : rig.backClearance;
    rig.stowedNow = false;
  }
  for (const k of ["head","chest"]) rig.sockets[k] ||= mkSocket(SOCKETS[k]);
  rig.sockets.head.scale.setScalar(.66 * size.width);
  if (A.earPin && !rig.backStow) {
    // 六阶耳针沿右耳外沿固定。还原头部插槽缩放，避免仍按旧小头的位置埋入脸颊。
    A.earPin.position.set(1.02 * size.span, .20, .091).divideScalar(rig.sockets.head.scale.x);
  }
  if (sel.whole && !rig.isHero) {
    // 首领脚本可能先于或晚于 GLB 挂上旧冠甲。整模只保留其光效和动态附件。
    const cover = o => { if (o.isMesh && o.userData.sil && o.material === A.mat) o.visible = false; };
    for (const s of [rig.sockets.head, rig.sockets.chest]) {
      s.children.forEach(cover);
      s.addEventListener("childadded", e => cover(e.child));
    }
  }
  for (const m of bodyMeshes) m.visible = false;
  const equipment = [];
  root.traverse(o => { if (o.isMesh && !o.isSkinnedMesh && !tracked.has(o)) equipment.push(o); });
  for (const o of equipment) addAnimeOutline(o,"weapon");
  if (A.pixelSprite) A.pixelSprite.mesh.visible = false;
  A.body.add(root);
  root.position.y = 0.008; // 脚底离地 8mm，杜绝跑动蹬地时脚尖穿入地面被误判为遮挡剪影
  rig.ready = true;
  stats.attached++; stats.live++;
}

/** 释放：几何体由模板共享不销毁；材质交 disposeTree；母骨架骨骼纹理在此回收 */
export function disposeRig(A) {
  const rig = A && A.rig;
  if (!rig || rig.disposed) return;
  rig.disposed = true;
  for (const release of rig.releaseBatches || []) release();
  if (rig.ready) {
    if (rig.mixer) { rig.mixer.stopAllAction(); rig.mixer.uncacheRoot(rig.root); }
    rig.skeleton?.dispose();
    stats.live = Math.max(0, stats.live - 1);
  }
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const approach = (cur, tgt, rate) => cur + (tgt - cur) * Math.min(1, rate);
const swing = action => Math.cos(2 * Math.PI * action.time / action.getClip().duration + Math.PI / 4);

/** 每帧驱动：在 animateHumanoid 末尾调用（程序化关节已写入本帧姿态） */
export function updateRig(A, st, dt) {
  const rig = A.rig;
  if (!rig || !rig.ready) return;
  // 1) 实测水平速度（米/秒）驱动步频同步，杜绝滑步
  const wp = A.root.position;
  if (rig.prevX !== null && dt > 0) {
    const v = Math.hypot(wp.x - rig.prevX, wp.z - rig.prevZ) / dt;
    rig.speed = approach(rig.speed, v < 30 ? v : 0, dt * 10);
  }
  rig.prevX = wp.x; rig.prevZ = wp.z;
  const sp = st.speed || 0;
  const v = rig.speed > 0.05 ? rig.speed : sp * 5.3;
  // 2) 动画层目标权重
  const tgt = { Idle: 0, Walk: 0, Run: 0, Dash: 0, Fly: 0, Meditate: 0, Hit: 0, Death: 0 };
  if (st.dead) {
    tgt.Death = 1;
    if (!rig.deadPlayed) { rig.actions.Death.reset().play(); rig.deadPlayed = true; }
  } else {
    rig.deadPlayed = false;
    if (st.sit) tgt.Meditate = 1;
    else if (st.fly) tgt.Fly = 1;
    else if (st.dash) tgt.Dash = 1;
    else if (sp > 0.04 && v > 0.15) {
      const r = Math.max(0, Math.min(1, (v - 1.8) / 1.6));
      tgt.Run = r; tgt.Walk = 1 - r;
    } else tgt.Idle = 1;
    if (st.hurt > 0 && !st.attack && !st.sit) {
      if (rig.hitT <= 0) rig.actions.Hit.reset().play();
      rig.hitT = 0.3;
    }
  }
  if (rig.hitT > 0) { rig.hitT -= dt; tgt.Hit = 0.75; }
  const rate = dt / 0.12;
  let sum = 0;
  for (const n in tgt) { rig.w[n] = approach(rig.w[n] || 0, tgt[n], rate); sum += rig.w[n]; }
  for (const n in tgt) rig.actions[n].setEffectiveWeight(sum > 0 ? rig.w[n] / Math.max(1, sum) : (n === "Idle" ? 1 : 0));
  rig.actions.Walk.timeScale = Math.max(0.6, Math.min(2.2, v / 1.45));
  rig.actions.Run.timeScale = Math.max(0.8, Math.min(1.8, v / 3.9));
  // PropertyMixer 不会重写未变化的通道。先恢复上一帧叠加武打层之前的骨姿，
  // 否则静止轨和 dt=0 的受击刷新都会在上一次 slerp 结果上继续混合。
  if (rig.poseOverlay) {
    for (const bone of rig.poseOverlay) bone.quaternion.copy(rig.clipRotations.get(bone));
    rig.poseOverlay.length = 0;
  }
  rig.mixer.update(dt);

  // 3) 程序化武打层权重（上半身 / 下半身 / 脊柱 / 头）
  const L = A.look;
  // 三至五阶仍借用耳针收拔动画。在手中实体变为可见前，保留背上的金箍棒。
  const stowNow = !!rig.backStow && (st.sit || (A.earPin && !A.weapon.visible) ||
    (!st.armed && !st.attack && !st.cast && !st.aim && !st.dead && !st.fly));
  const holding = !!((L.weapon && (!A.sheathable || A.drawn > 0.5)) || (L.special === "zhenhai" && st.armed)) && !st.sit && !st.dead && !stowNow;
  const drawing = A.sheathable && A.drawn > 0 && A.drawn < 1 && !st.attack;
  const act = !!(st.attack || st.cast || st.aim || drawing) && !st.dead && !st.sit;
  const walking = tgt.Run + tgt.Walk > 0;
  const npcPose = !rig.isHero && !walking && !st.dead && !st.sit && !st.fly && !st.dash;
  const wUp = st.dead || st.sit ? 0 : act || holding || npcPose ? 1 : st.talk ? 0.85 : 0;
  // 单手持剑移动仍保留左臂与同侧腿的反向摆动。青冥副剑、收拔剑与施法需要双手姿态。
  const freeLeft = walking && holding && !act && !st.talk && L.weapon === "sword" && !A.offhandSword;
  const wLow = act && !st.fly ? (st.attack ? 1 : 0.35) : npcPose ? 0.5 : 0;
  const wSpine = act || npcPose ? 1 : holding && sp < 0.1 ? 0.4 : 0;
  const wHead = act || st.talk || st.look || npcPose ? 1 : 0;
  const blendRate = dt / 0.08;
  // 移动首帧就交还整条髋腿链；后摇、收拔、上身施法均不能再混入站立姿态。
  rig.wUp = approach(rig.wUp, wUp, blendRate);
  rig.wLeft = approach(rig.wLeft, freeLeft ? 0 : wUp, blendRate);
  if (freeLeft) {
    // 旧成人持剑跑姿把肩关节外旋了 110°，会将 Q 版广袖包到拳心。
    // 让肩随步频前后摆，把原来的持剑方向在腕部反解出来，握柄轴仍穿过拳心。
    const run = rig.actions.Run, walk = rig.actions.Walk;
    const strength = clamp01((sp - .06) * 2) * rig.wUp;
    const r = A.armR.rotation;
    _pw.copy(A.armR.quaternion).multiply(A.foreR.quaternion);
    r.set(r.x + strength * (.32 * swing(run) * tgt.Run + .18 * swing(walk) * tgt.Walk),
      r.y * (1 - .82 * strength), r.z);
    _q.copy(A.armR.quaternion).multiply(A.foreR.quaternion).invert().multiply(_pw);
    A.weapon.quaternion.premultiply(_q);
  }
  if (rig.isHero && holding && !act && !st.fly && !st.dash) {
    if (L.special === "xuelian" && !walking) {
      // 让护手探出广袖，整条刀柄仍绕拳心转动。
      A.weapon.rotation.x += .27 * rig.wUp;
      A.weapon.rotation.y -= .34 * rig.wUp;
    } else if (L.special === "longhun") {
      // 持杖走跑与驻立始终握在杖尾以上 .455m；只在原悬浮姿态下修正肩腕。
      const wf = A._wFloat;
      if (wf) {
        A.armR.rotation.set(-.44 - .22 * (wf.y - .12), 0, .51);
        A.foreR.rotation.set(-.78, 0, 0);
        _q.copy(A.chest.quaternion).multiply(A.armR.quaternion).multiply(A.foreR.quaternion).invert();
        A.weapon.rotation.set(wf.rx - .21, wf.ry, wf.rz);
        A.weapon.quaternion.premultiply(_q);
      }
      A.weapon.position.set(0, 0, .47).applyQuaternion(A.weapon.quaternion);
    }
  }
  rig.wLow = walking ? 0 : approach(rig.wLow, wLow, blendRate);
  rig.wSpine = approach(rig.wSpine, wSpine, blendRate); rig.wHead = approach(rig.wHead, wHead, blendRate);
  if (rig.wUp + rig.wLeft + rig.wLow + rig.wSpine + rig.wHead > 0.002) applyProcedural(rig, A);

  // 金箍棒以混合后的实际手姿反解。换装可能继承上一把武器的拔出进度，
  // 收拔中棍身也已经伸长；手臂尚未抬起时从水平扛棒渐入原握姿。
  if (rig.isHero && L.weapon === "ruyi" && !stowNow && A.weapon.visible &&
      !st.dead && !st.sit && !st.fly && !st.dash && !st.attack && !st.cast && !st.aim) {
    const stage = L.rodStage || 1;
    const tilt = stage < 3 ? -.72 + .08 * sp : -2.45 - .026 * (stage - 1) - .08 * sp;
    const hand = rig._world?.get(rig.bones.HandR) || rig.C.HandR;
    _q.copy(hand).multiply(rig.sockets.handR.quaternion).invert();
    A.weapon.rotation.set(THREE.MathUtils.lerp(stage < 3 ? 0 : -Math.PI, tilt, rig.wUp),
      stage < 3 ? .1 : .24, .1);
    A.weapon.quaternion.premultiply(_q);
  }

  // 4) 受击白闪同步（程序化身体共用 A.mat.emissive）
  const e = A.mat.emissive;
  if (!rig.emi.equals(e)) { rig.emi.copy(e); for (const k in rig.mats) rig.mats[k].emissive.copy(e); }

  rigExtras(rig, A, st, dt, v);
  // 焚沙左刀可能在骨架就绪后才挂到旧前臂。保留装备树与独立出招旋转，用一层局部变换跟随左手。
  const twin = A.cityGear?.twin;
  if (twin && twin.parent !== A.handL) {
    if (!rig.twinSocket) {
      const socket = rig.twinSocket = new THREE.Group();
      socket.matrixAutoUpdate = false;
      twin.parent.add(socket);
      socket.add(twin);
      twin.position.set(0,0,0);
      for (const child of twin.children) addAnimeOutline(child, "weapon");
    }
    const socket = rig.twinSocket;
    socket.parent.updateWorldMatrix(true, false);
    A.handL.updateWorldMatrix(true, false);
    socket.matrix.copy(socket.parent.matrixWorld).invert().multiply(A.handL.matrixWorld);
    socket.matrixWorldNeedsUpdate = true;
  }
  // 5) 武器双态：长兵脱战斜背背脊，入战/施法/御剑回到手骨插槽
  if (A.sheath) {
    if (L.weapon === "sword") {
      // 旧程序化姿态每帧会重写完整欧拉角。坐下时收平，避免鞘尾穿地。
      A.sheath.rotation.set(st.sit ? -.24 : -.97, .085, -.15);
    } else A.sheath.position.y = st.sit ? .045 : 0;
  }
  if (rig.backStow && A.weapon) {
    const stow = stowNow;
    if (stow !== rig.stowedNow) { rig.stowedNow = stow; (stow ? rig.backSock : rig.weaponHome).add(A.weapon); }
    if (A.earPin) A.earPin.visible = false;
    if (stow) {
      A.weapon.visible = true;
      A.weapon.quaternion.copy(rig.backRotation);
      A.weapon.position.copy(rig.backOffset);
      A.weapon.scale.set(1, 1, 1);
    }
  }
}
function rigExtras(rig, A, st, dt, v) {
  if (rig.relicY != null) {
    const p = A.relic.g.position;
    if (A.relic.kind === "orb") {
      // 灵珠原先绕头一周，现绕左腰外的小椭圆，避开持兵手与正脸。
      p.set(-.62 + .095*p.x, .46 + .55*(p.y-1.05), .13 + .22*p.z);
    } else p.y = .50 + .55*(p.y-rig.relicY);
  }
  // 6) 齐套觉醒全身共鸣：轮辋高光换成套装色并呼吸脉动 + 脚下套装法阵光环
  rig.clock = (rig.clock || 0) + dt;
  const glow = A.setGlow;
  if (glow && rig.rim) {
    if (!rig.aura) {
      const g = new THREE.Group(), mk = (geo, op) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.layers.set(LAYER_FX); g.add(m); return m; };
      rig.auraRing = mk(new THREE.RingGeometry(0.46, 0.56, 36), 0.55); rig.auraDisc = mk(new THREE.CircleGeometry(0.46, 28), 0.14);
      g.position.y = 0.025; g.name = "set-aura"; A.root.add(g); rig.aura = g;
    }
    rig.rim.c.value.setHex(glow); rig.rim.b.value = 1.7 + 0.5 * Math.sin(rig.clock * 3.2);
    rig.aura.visible = !st.dead && !st.fly;
    rig.auraRing.material.color.setHex(glow); rig.auraDisc.material.color.setHex(glow);
    rig.auraRing.rotation.z = rig.clock * 1.4;
    rig.aura.scale.setScalar(1 + 0.06 * Math.sin(rig.clock * 3.2));
  } else if (rig.rim && rig.rim.b.value !== 1) {
    rig.rim.c.value.setHex(0xfff2d8); rig.rim.b.value = 1;
    if (rig.aura) rig.aura.visible = false;
  }
  // 7) 战靴足迹：脚踝骨落地（滞回判定）时回调，主角落尘并在齐套时溅起套装色灵光
  if (A.onFootstep && v > 0.5 && !st.fly && !st.dead && !st.sit) {
    const y0 = A.root.position.y;
    for (const s of ["L", "R"]) {
      rig.bones["Foot" + s].getWorldPosition(_v);
      const h = _v.y - y0, k = "up" + s;
      if (h > 0.13) rig[k] = true;
      else if (h < 0.1 && rig[k]) { rig[k] = false; A.onFootstep(_v.x, y0, _v.z, s); }
    }
  }
}

const GROUP = {
  Hips: "low", Spine: "spine", Chest: "spine", Neck: "head", Head: "head", HairRoot: null,
  ShoulderL: "left", UpperArmL: "left", ForearmL: "left", HandL: "left", WeaponSocketL: null,
  ShoulderR: "up", UpperArmR: "up", ForearmR: "up", HandR: "up", WeaponSocketR: null,
  ThighL: "low", ShinL: "low", FootL: "low", ToeL: "low", ThighR: "low", ShinR: "low", FootR: "low", ToeR: "low",
  Cape1: null, Cape2: null, BackSocket: null, WaistSocketL: null, WaistSocketR: null, Root: null
};
const _J = {};
function procWorld(A) {
  const qP = A.pelvis.quaternion, qC = A.chest.quaternion;
  const J = _J;
  const set = (n, q) => (J[n] || (J[n] = new THREE.Quaternion())).copy(q);
  set("Hips", qP);
  set("Spine", _q.copy(qP).slerp(qC, 0.5));
  set("Chest", qC);
  _q2.copy(qC).multiply(A.head.quaternion);
  set("Neck", _q.copy(qC).slerp(_q2, 0.4));
  set("Head", _q2);
  for (const s of ["L", "R"]) {
    set("Shoulder" + s, qC);
    _q.copy(qC).multiply(A["arm" + s].quaternion);
    set("UpperArm" + s, _q);
    _q.multiply(A["fore" + s].quaternion);
    set("Forearm" + s, _q); set("Hand" + s, _q);
    _q.copy(qP).multiply(A["leg" + s].quaternion);
    set("Thigh" + s, _q);
    _q.multiply(A["shin" + s].quaternion);
    set("Shin" + s, _q);
    _q3.copy(_q).slerp(qP, 0.65);
    set("Foot" + s, _q3); set("Toe" + s, _q3);
  }
  return J;
}

function applyProcedural(rig, A) {
  const J = procWorld(A);
  const clip = rig.clipRotations ||= new Map();
  const overlay = rig.poseOverlay ||= [];
  const W = { up: rig.wUp, left: rig.wLeft, low: rig.wLow, spine: rig.wSpine, head: rig.wHead };
  const world = rig._world || (rig._world = new Map());
  // rig.root 位于 A.body 之下且自身无旋转：父级世界朝向只取骨架节点相对 rig.root 的朝向
  const base = rig._base || (rig._base = new THREE.Quaternion());
  base.identity();
  let p = rig.bones.Root.parent;
  const chain = [];
  while (p && p !== rig.root) { chain.push(p); p = p.parent; }
  for (let i = chain.length - 1; i >= 0; i--) base.multiply(chain[i].quaternion);
  for (const b of rig.order) {
    const parentW = b.parent && b.parent.isBone ? world.get(b.parent) : base;
    const g = GROUP[b.name];
    const w = g ? W[g] : 0;
    if (w > 0.001 && J[b.name]) {
      if (!clip.has(b)) clip.set(b, new THREE.Quaternion());
      clip.get(b).copy(b.quaternion);
      overlay.push(b);
      // procLocal = inv(parentW) · J · C
      _q.copy(parentW).invert().multiply(J[b.name]).multiply(rig.C[b.name]);
      if (w >= 0.999) b.quaternion.copy(_q); else b.quaternion.slerp(_q, w);
    }
    const qw = world.get(b) || new THREE.Quaternion();
    qw.copy(parentW).multiply(b.quaternion);
    world.set(b, qw);
  }
}

/* ================================================================ 四足妖兽真 3D 蒙皮骨架（M4） ================================================================ */
export const BEAST_URL = "./models/rig-beast.glb";
const BEAST_ROLE = { fur: "fur", furback: "furback", belly: "belly" };
/** 为 makeWolf 系妖兽 / 灵兽挂接蒙皮骨架：pal = { fur, furback, belly, eyeCol }；模板未就绪时先保留程序化多关节身体 */
export function attachBeastRig(A, pal, bodyMeshes) {
  if (getGfxStyle() !== "hd") return null;
  const rig = A.rig = { ready: false, beast: true, A, L: pal, bodyMeshes, disposed: false };
  onTreeDispose(A.root, () => disposeRig(A));
  const go = () => { if (!rig.disposed && A.root) buildBeast(rig); };
  const st = store(BEAST_URL);
  if (st.state === "ready") go(); else loadRigTemplate(BEAST_URL).then(go).catch(() => {});
  return rig;
}
function buildBeast(rig) {
  const { A, L, bodyMeshes } = rig, T = store(BEAST_URL);
  const whole = "P_char_" + A.kind;
  const dedicated = T.partMap[whole]?.getObjectByProperty("isSkinnedMesh", true);
  const parts = dedicated ? [whole] : Object.keys(T.partMap).filter(k => !k.startsWith("P_char_"));
  const root = cloneSelection(T, parts);
  root.name = "rig3d-beast";
  const bones = {};
  root.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  let master = null; const mats = {};
  root.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    if (!master) master = o.skeleton; else o.bind(master, o.bindMatrix);
    const role = o.material.name || "fur";
    const col = BEAST_ROLE[role] ? L[role] : roleColor(role, L);
    const key = o.material.uuid;
    const m = mats[key] || (mats[key] = rigMat(o.material, col, role, rig));
    o.material = m; o.frustumCulled = false; o.castShadow = true;
    o.userData.sharedGeo = true; o.userData.rigMesh = true;
    o.userData.sil = !!dedicated || role === "fur" || role === "furback";
  });
  const meshes = [];
  root.traverse(o => { if (o.isSkinnedMesh) meshes.push(o); });
  for (const o of meshes) addAnimeOutline(o);
  Object.assign(rig,{ root, bones, mats, meshes, skeleton:master });
  rig.C = {}; for (const n in bones) rig.C[n] = T.rest[n].C;
  rig.order = [];
  const visit = (b) => { rig.order.push(b); for (const c of b.children) if (c.isBone) visit(c); };
  visit(bones.Root);
  rig.emi = new THREE.Color(0, 0, 0);
  for (const m of bodyMeshes) m.visible = false;
  A.body.add(root);
  root.position.y = 0.006;
  rig.ready = true;
  stats.attached++; stats.live++;
}
const LEG_KEYS = ["FL", "FR", "BL", "BR"];
const _BJ = {};
/** 每帧在 animateWolf 末尾调用：对角小跑 / 蓄势伏低 / 扑咬 / 倒地的程序化关节 → 骨骼（世界对齐帧无损重定向） */
export function updateBeastRig(A) {
  const rig = A.rig;
  if (!rig || !rig.ready || !rig.beast) return;
  const J = _BJ, set = (n, q) => (J[n] || (J[n] = new THREE.Quaternion())).copy(q);
  const qT = A.torso.quaternion;
  set("Root", _q.identity()); set("Torso", qT);
  _q.copy(qT).multiply(A.neck.quaternion); set("Neck", _q);
  _q.multiply(A.head.quaternion); set("Head", _q);
  _q.multiply(A.jaw.quaternion); set("Jaw", _q);
  _q.copy(qT);
  for (let i = 0; i < 3; i++) { _q.multiply(A.tail[i].quaternion); set("Tail" + (i + 1), _q); }
  for (let i = 0; i < 4; i++) {
    _q2.copy(qT).multiply(A.legs[i].hip.quaternion); set("Hip" + LEG_KEYS[i], _q2);
    _q2.multiply(A.legs[i].knee.quaternion); set("Knee" + LEG_KEYS[i], _q2);
  }
  const world = rig._world || (rig._world = new Map());
  const base = rig._base || (rig._base = new THREE.Quaternion());
  base.identity();
  const chain = []; let p = rig.bones.Root.parent;
  while (p && p !== rig.root) { chain.push(p); p = p.parent; }
  for (let i = chain.length - 1; i >= 0; i--) base.multiply(chain[i].quaternion);
  for (const b of rig.order) {
    const parentW = b.parent && b.parent.isBone ? world.get(b.parent) : base;
    if (J[b.name]) b.quaternion.copy(_q3.copy(parentW).invert().multiply(J[b.name]).multiply(rig.C[b.name]));
    const qw = world.get(b) || new THREE.Quaternion();
    qw.copy(parentW).multiply(b.quaternion); world.set(b, qw);
  }
  const e = A.mat.emissive;
  if (!rig.emi.equals(e)) { rig.emi.copy(e); for (const k in rig.mats) rig.mats[k].emissive.copy(e); }
}
