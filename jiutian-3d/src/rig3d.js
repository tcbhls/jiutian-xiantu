// v2.0 真 3D 骨骼换装角色运行时（类王者荣耀高清风格化蒙皮角色）
// - 资产：tools/build-rig3d-blender.py 由 Blender 5.3 无头导出的 assets/models/rig-hero.glb（30 骨统一母骨架 + 模块化换装部件 + 8 条 60fps 动画）
// - 加载：Android WebView file:// 下禁止 fetch，统一走 XMLHttpRequest(arraybuffer，接受 status 200/0) + GLTFLoader.parse
// - 克隆：SkeletonUtils.clone 后把全部部件重绑到同一副母骨架（单骨骼纹理、单 AnimationMixer 驱动全部换装件）
// - 动作：Blender 动画层（待机/走/跑/闪/御剑/打坐/受击/倒地）+ actor-motions.js 程序化武打层按骨骼组 0.08s 交叉混合
// - 挂点：程序化骨架上的武器/剑鞘/葫芦/剑匣/耳针等全部"世界对齐"转挂到骨骼插槽，战斗时武器严丝合缝握于 HandR 随骨骼挥砍
import { THREE, gradTex, getGfxStyle, LAYER_FX } from "./gfx.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";

export const RIG_URL = "./models/rig-hero.glb";
/** 接入真 3D 骨骼的外观：主角 + 全 5 章核心 NPC / 道侣 / 首领（其余路人保留真实迈腿的程序化 3D 身体，控制手机端绘制批次） */
export const RIG_KINDS = { hero: 1, hero_sect: 1, ycs: 1, ay: 1, lsn: 1, jxm: 1, zfy: 1, qx: 1, sm: 1, boss: 1, licang: 1, blood_lord: 1, hc: 1, lzw: 1, chzr: 1, syq: 1, lpp: 1, gqh: 1, ql: 1, han: 1 };
const HAIR = { bun: "P_hair_bun", long: "P_hair_long", saintess: "P_hair_saintess", pony: "P_hair_pony", crown: "P_hair_crown", loose: "P_hair_loose",
  wild: "P_hair_wild", topknot: "P_hair_topknot", scholar: "P_hair_topknot", wood_bun: "P_hair_lowbun", iron_bun: "P_hair_lowbun", updo: "P_hair_lowbun", kerchief: "P_hair_lowbun" };

const STORES = {};
const store = (url) => STORES[url] || (STORES[url] = { url, state: "idle", gltf: null, rest: null, clips: null, waiters: [], error: "" });
const tpl = store("./models/rig-hero.glb");
const stats = { loads: 0, attached: 0, live: 0, errors: 0 };
export function rigStats() { return { ...stats, state: tpl.state, error: tpl.error }; }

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

/** 加载并解析母骨架模板（每个 GLB 全局只解析一次；默认人形母骨架，妖兽传 BEAST_URL） */
export function loadRigTemplate(url = RIG_URL) {
  const tpl = store(url);
  if (tpl.state === "ready") return Promise.resolve(tpl);
  if (tpl.state === "loading") return new Promise((res, rej) => tpl.waiters.push([res, rej]));
  tpl.state = "loading"; stats.loads++;
  return new Promise((res, rej) => {
    tpl.waiters.push([res, rej]);
    xhrArrayBuffer(url).then((buf) => new Promise((ok, bad) => new GLTFLoader().parse(buf, "", ok, bad))).then((gltf) => {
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
        if (o.isMesh) { o.geometry.userData.sharedGeo = true; }
      });
      tpl.rest = rest;
      tpl.state = "ready";
      for (const [ok] of tpl.waiters.splice(0)) ok(tpl);
    }).catch((e) => {
      tpl.state = "failed"; tpl.error = String(e && e.message || e); stats.errors++;
      for (const [, bad] of tpl.waiters.splice(0)) bad(e);
    });
  });
}

/* ---------- 材质：多阶赛璐珞 Toon + 视线轮辋高光（Rim Light） ---------- */
const RIM = { value: new THREE.Color(0xfff2d8) };
function rigMat(color, role, rim = null) {
  const m = new THREE.MeshToonMaterial({ color, gradientMap: gradTex });
  m.userData.rigOwned = true;
  m.userData.role = role;
  const rimK = role === "eye" || role === "mouth" || role === "white" ? 0.0 : role === "hair" ? 0.42 : 0.55;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRimColor = rim ? rim.c : RIM;
    sh.uniforms.uRimK = { value: rimK };
    sh.uniforms.uRimBoost = rim ? rim.b : { value: 1 };
    sh.fragmentShader = "uniform vec3 uRimColor; uniform float uRimK, uRimBoost;\n" + sh.fragmentShader.replace("#include <opaque_fragment>",
      `{ vec3 vd = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition);
         float rim = 1.0 - clamp(dot(normalize(normal), vd), 0.0, 1.0);
         outgoingLight += uRimColor * smoothstep(0.58 - 0.12 * (uRimBoost - 1.0), 0.96, rim) * uRimK * uRimBoost; }
       #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => "rig-rim-" + rimK;
  return m;
}

const SKIN = 0xf3cfa8, INK = 0x1c1816, WHITE = 0xfbf7ee, GOLD = 0xcaa23a, BLUSH = 0xf2a08e;
function darken(hex, k) { const c = new THREE.Color(hex); c.multiplyScalar(k); return c.getHex(); }
/** 配色角色 → LOOKS 外观色（换装 = 部件切换 + 实时重着色） */
export function roleColor(role, L) {
  switch (role) {
    case "skin": return L.skin || SKIN;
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
    case "ribbon": return L.ribbon ?? L.robe2 ?? 0x4a7fb5;
    case "armor": return L.armor ?? 0x6f7780;
    case "cape": return L.cape ?? 0x2f3a6a;
    case "sole": return 0xf2ede0;
    case "crown": return L.crown ?? L.ribbon ?? GOLD;
    case "beard": return L.beard || L.hair || 0xe0dcd4;
    case "apron": return L.apron ?? 0xf2e6cc;
    default: return role.startsWith("fix_") ? parseInt(role.slice(4), 16) : 0xffffff;
  }
}

/** 由外观推导 5 部位换装部件（6 槽装备 meshKey 优先；模板尚无该部件时回落到同槽默认件，永不光身） */
export function partsForLook(L, has = null, hero = true) {
  const ok = (k) => !!k && (!has || has.has(k));
  const long = L.skirt !== "mid" && L.skirt !== "none";
  const autoA = L.armor ? (long ? "P_a_long_armor" : "P_a_mid_armor") : (long ? (L.sleeve === "narrow" ? "P_a_long_armor" : "P_a_long_wide") : "P_a_mid_narrow");
  const a = ok(L.meshA) ? L.meshA : autoA;
  const pick = (k, def) => (ok(k) ? k : def);
  const hair = L.style === "bald" || L.style === "none" ? null : pick(L.meshHair || HAIR[L.style], "P_hair_bun");
  const head = hero ? pick(L.meshHead, "P_head_h_cloth") : (ok(L.meshHead) ? L.meshHead : null);
  const parts = ["P_body_base", hair, head, a, pick(L.meshLegs, "P_legs_l_cloth"), pick(L.meshFeet, "P_feet_f_cloth")].filter(Boolean);
  if (L.cape) parts.push(pick(L.meshCape, "P_cape_default"));
  const beard = L.fullBeard ? "P_beard_full" : L.beard ? "P_beard_long" : L.mustache ? "P_beard_mustache" : null;
  if (beard && ok(beard)) parts.push(beard);
  if (L.apron && ok("P_extra_apron")) parts.push("P_extra_apron");
  return { parts, long, armorless: !L.armor && L.sleeve === "narrow" && long };
}

/* ---------- 程序化关节 → 骨骼插槽（世界对齐帧）映射：pos 为 Three 模型空间关节枢轴 ---------- */
const SOCKETS = {
  pelvis: ["Hips", [0, 0.84, 0], 1],
  chest: ["Chest", [0, 1.0, 0], 1],
  head: ["Head", [0, 1.375, 0.004], 0.66],
  armL: ["UpperArmL", [-0.168, 1.30, 0], 1], armR: ["UpperArmR", [0.168, 1.30, 0], 1],
  foreL: ["ForearmL", [-0.174, 1.035, 0], 1], foreR: ["ForearmR", [0.174, 1.035, 0], 1],
  legL: ["ThighL", [-0.088, 0.84, 0], 1], legR: ["ThighR", [0.088, 0.84, 0], 1],
  shinL: ["ShinL", [-0.092, 0.46, 0.004], 1], shinR: ["ShinR", [0.092, 0.46, 0.004], 1],
  cape: ["Cape1", [0, 1.31, -0.11], 1]
};
const HAND_SOCKET = { L: ["HandL", [-0.179, 0.752, 0.024]], R: ["HandR", [0.179, 0.752, 0.024]] };
/** 逐类兵刃校准表：grip = 握持点相对拳心微调（世界对齐帧，米），back = 背负时从握持点到兵刃中点的回缩长度 */
export const WEAPON_CALIB = {
  sword: { grip: [0, 0, 0.004] }, saber: { grip: [0, -0.004, 0.006] }, greatsaber: { grip: [0, -0.01, 0.008] },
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
  const go = () => { if (!rig.disposed && A.root) buildRig(rig); };
  if (tpl.state === "ready") go();
  else loadRigTemplate().then(go).catch(() => { /* 资产缺失：保留程序化身体兜底 */ });
  return rig;
}

function buildRig(rig) {
  const { A, L, bodyMeshes } = rig;
  // 只克隆当前换装选中的部件：模板上暂时摘下其余 40+ 套装件，克隆后原样挂回（换装重建零冗余克隆）
  const scene = tpl.gltf.scene;
  if (!tpl.partMap) {
    tpl.partMap = {};
    scene.traverse((o) => { if (/^P_[a-z]+_/.test(o.name) && !/_\d+$/.test(o.name)) tpl.partMap[o.name] = o; });
  }
  const sel = partsForLook(L, new Set(Object.keys(tpl.partMap)), /^hero/.test(A.kind || "hero"));
  rig.sel = sel;
  rig.isHero = /^hero/.test(A.kind || "hero");
  const detached = [];
  for (const k in tpl.partMap) if (!sel.parts.includes(k)) { const o = tpl.partMap[k]; detached.push([o, o.parent]); o.parent.remove(o); }
  const root = SkeletonUtils.clone(scene);
  for (const [o, p] of detached) p.add(o);
  root.name = "rig3d";
  root.userData.isRig3D = true;
  const bones = {};
  root.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  const parts = {};
  root.traverse((o) => { if (/^P_[a-z]+_/.test(o.name) && !/_\d+$/.test(o.name)) parts[o.name] = o; });
  // 统一母骨架：所有部件重绑到同一 Skeleton（单骨骼纹理 + 单次矩阵更新）
  let master = null;
  const mats = {};
  const meshes = [];
  root.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    if (!master) master = o.skeleton;
    else o.bind(master, o.bindMatrix);
    const role = o.material.name || "robe";
    if (role === "pants_hi" && sel.long) { o.visible = false; }
    rig.rim = rig.rim || { c: { value: new THREE.Color(0xfff2d8) }, b: { value: 1 } };
    const m = mats[role] || (mats[role] = rigMat(roleColor(role, L), role, rig.rim));
    m.side = role === "robe" || role === "cape" || role === "robe2" ? THREE.DoubleSide : THREE.FrontSide;
    o.material = m;
    o.frustumCulled = false;
    o.castShadow = true; o.receiveShadow = false;
    o.userData.sharedGeo = true;
    o.userData.rigMesh = true;
    o.userData.sil = role === "robe" || role === "skin" || role === "hair" || role === "armor" || role === "boots";
    meshes.push(o);
  });
  rig.root = root; rig.bones = bones; rig.parts = parts; rig.mats = mats; rig.meshes = meshes; rig.skeleton = master;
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
  rig.wUp = 0; rig.wLow = 0; rig.wSpine = 0; rig.wHead = 0;
  rig.prevX = null; rig.prevZ = null; rig.speed = 0; rig.deadPlayed = false; rig.hitT = 0;
  rig.emi = new THREE.Color(0, 0, 0);

  // 插槽：世界对齐（socket 世界朝向 = 程序化关节世界朝向）
  root.updateMatrixWorld(true);
  const mkSocket = (boneName, pos, scale = 1) => {
    const b = bones[boneName];
    const s = new THREE.Group();
    s.name = "sock_" + boneName;
    s.position.copy(b.worldToLocal(_v.set(pos[0], pos[1], pos[2])));
    s.quaternion.copy(rig.C[boneName]).invert();
    s.scale.setScalar(scale);
    b.add(s);
    return s;
  };
  rig.sockets = {};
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
    const [bn, pos] = HAND_SOCKET[side];
    const s = rig.sockets["hand" + side] = mkSocket(bn, pos);
    s.add(hand); hand.position.set(0, 0, 0); hand.quaternion.identity();
    const cal = side === "R" && WEAPON_CALIB[L.weapon];
    if (cal) hand.position.fromArray(cal.grip);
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
      if (!s) { const [bn, pos, sc] = SOCKETS[k]; s = rig.sockets[k] = mkSocket(bn, pos, sc); }
      s.add(c);
    }
  }
  // 5.5 头身英雄比例下的收纳挂点校准：Q 版宽腰/厚背体素的剑鞘、刀鞘、葫芦、剑匣贴回真 3D 腰背
  const pel = rig.sockets.pelvis;
  if (pel) for (const c of pel.children) { c.position.x *= 0.55; c.position.y += 0.06; c.position.z -= 0.01; }
  const back = rig.sockets.chest;
  if (back) for (const c of back.children) if (c.position.z < -0.12) c.position.z += 0.085;
  // M3 逐件校准：养剑葫改为右腰斜挎、剑匣居中贴背并按 5.5 头身缩放、拳铠前臂按纤细臂围收窄
  if (A.gourd) {
    const s = rig.sockets.pelvis || (rig.sockets.pelvis = mkSocket(...SOCKETS.pelvis));
    s.add(A.gourd);
    A.gourd.position.set(0.17, 0.02, -0.03); A.gourd.scale.setScalar(0.72);
    A.gourd.userData.baseRot = [0.08, 0.35, 0.22];
  }
  if (A.swordBoxObj) { const b = A.swordBoxObj.box; b.position.x = 0; b.position.y = 0.21; b.rotation.set(0.06, 0, 0.08); b.scale.setScalar(0.7); }
  for (const side of ["L", "R"]) {
    const s = rig.sockets["fore" + side];
    if (s) for (const c of s.children) c.scale.set(0.74, 1, 0.74);
  }
  // 脱战背负：灵杖/长枪/三叉戟/1~5 阶金箍棒斜背背脊（六阶保留耳际金针）
  const W0 = L.weapon;
  rig.backStow = !!A.weapon && (W0 === "mage_staff" || W0 === "spear" || W0 === "trident" || W0 === "staff" || (W0 === "ruyi" && (L.rodStage || 1) <= 5));
  if (rig.backStow) {
    rig.weaponHome = A.weapon.parent;
    rig.backSock = mkSocket("BackSocket", [0, 1.12, -0.16]);
    rig.backLen = (WEAPON_CALIB[W0] && WEAPON_CALIB[W0].back) || 0.35;
    rig.stowedNow = false;
  }
  for (const m of bodyMeshes) m.visible = false;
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
  if (rig.ready) {
    if (rig.mixer) { rig.mixer.stopAllAction(); rig.mixer.uncacheRoot(rig.root); }
    rig.skeleton?.dispose();
    stats.live = Math.max(0, stats.live - 1);
  }
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const approach = (cur, tgt, rate) => cur + (tgt - cur) * Math.min(1, rate);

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
  rig.mixer.update(dt);

  // 3) 程序化武打层权重（上半身 / 下半身 / 脊柱 / 头）
  const L = A.look;
  const stowNow = !!rig.backStow && (!!st.sit || (!st.armed && !st.attack && !st.cast && !st.aim && !st.dead && !st.fly));
  const holding = !!(L.weapon && (!A.sheathable || A.drawn > 0.5)) && !st.sit && !st.dead && !stowNow;
  const drawing = A.sheathable && A.drawn > 0 && A.drawn < 1 && !st.attack;
  const act = !!(st.attack || st.cast || st.aim || drawing) && !st.dead && !st.sit;
  const npcPose = !rig.isHero && sp < 0.1 && !st.dead && !st.sit && !st.fly;
  const wUp = st.dead || st.sit ? 0 : act || holding || npcPose ? 1 : st.talk ? 0.85 : 0;
  const wLow = act && !st.fly ? (st.attack ? 1 : 0.35) : npcPose ? 0.5 : 0;
  const wSpine = act || npcPose ? 1 : holding && sp < 0.1 ? 0.4 : 0;
  const wHead = act || st.talk || st.look || npcPose ? 1 : 0;
  const blendRate = dt / 0.08;
  rig.wUp = approach(rig.wUp, wUp, blendRate); rig.wLow = approach(rig.wLow, wLow, blendRate);
  rig.wSpine = approach(rig.wSpine, wSpine, blendRate); rig.wHead = approach(rig.wHead, wHead, blendRate);
  if (rig.wUp + rig.wLow + rig.wSpine + rig.wHead > 0.002) applyProcedural(rig, A);

  // 4) 受击白闪同步（程序化身体共用 A.mat.emissive）
  const e = A.mat.emissive;
  if (!rig.emi.equals(e)) { rig.emi.copy(e); for (const k in rig.mats) rig.mats[k].emissive.copy(e); }

  rigExtras(rig, A, st, dt, v);
  // 5) 武器双态：长兵脱战斜背背脊，入战/施法/御剑回到手骨插槽
  if (rig.backStow && A.weapon) {
    const stow = stowNow;
    if (stow !== rig.stowedNow) { rig.stowedNow = stow; (stow ? rig.backSock : rig.weaponHome).add(A.weapon); }
    if (A.earPin) A.earPin.visible = false;
    if (stow) {
      A.weapon.visible = true;
      A.weapon.quaternion.copy(BACK_Q);
      A.weapon.position.copy(BACK_DIR).multiplyScalar(-rig.backLen);
      A.weapon.scale.set(1, 1, 1);
    }
  }
}
function rigExtras(rig, A, st, dt, v) {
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
const BACK_DIR = new THREE.Vector3(-0.62, 0.78, -0.06).normalize();
const BACK_Q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), BACK_DIR);

const GROUP = {
  Hips: "low", Spine: "spine", Chest: "spine", Neck: "head", Head: "head", HairRoot: null,
  ShoulderL: "up", UpperArmL: "up", ForearmL: "up", HandL: "up", WeaponSocketL: null,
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
  const W = { up: rig.wUp, low: rig.wLow, spine: rig.wSpine, head: rig.wHead };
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
  const go = () => { if (!rig.disposed && A.root) buildBeast(rig); };
  const st = store(BEAST_URL);
  if (st.state === "ready") go(); else loadRigTemplate(BEAST_URL).then(go).catch(() => {});
  return rig;
}
function buildBeast(rig) {
  const { A, L, bodyMeshes } = rig, T = store(BEAST_URL);
  const root = SkeletonUtils.clone(T.gltf.scene);
  root.name = "rig3d-beast";
  const bones = {};
  root.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  let master = null; const mats = {};
  root.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    if (!master) master = o.skeleton; else o.bind(master, o.bindMatrix);
    const role = o.material.name || "fur";
    const col = BEAST_ROLE[role] ? L[role] : roleColor(role, L);
    const m = mats[role] || (mats[role] = rigMat(col, role));
    o.material = m; o.frustumCulled = false; o.castShadow = true;
    o.userData.sharedGeo = true; o.userData.rigMesh = true;
    o.userData.sil = role === "fur" || role === "furback";
  });
  rig.root = root; rig.bones = bones; rig.mats = mats; rig.skeleton = master;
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
