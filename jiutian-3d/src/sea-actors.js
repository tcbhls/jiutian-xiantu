// 第三章东海海妖与终极首领【黑潮化身·蚀脉鲲影】高精度 Blender 5.3 3D 模型与双阶段动画。
// 严格保持 { root, mat, body, fins, nail, crab, scale, time, flash } 接口与 silhouette / LAYER_FX 内存安全契约。
import { THREE, VB, makeActorMat, glowMat, LAYER_FX } from "./gfx.js";
import { getV080MeshGeo } from "./special-weapon-meshes.js";

function makeSolidPart(name, mat) {
  const geo = getV080MeshGeo(name, false);
  geo.userData.sharedGeo = true;
  const m = new THREE.Mesh(geo, mat);
  m.userData.sharedGeo = true;
  m.userData.sil = true;
  return m;
}

export function makeMarine(kind) {
  const root = new THREE.Group(), mat = makeActorMat(), body = new THREE.Group(), fins = [];
  const crab = kind === "crab", kun = kind === "tide_avatar";
  root.add(body);

  let nail = false, kunCore = null, vortexGrp = null, wingArcs = null;

  if (crab) {
    // 1. 铁甲礁蟹：厚重青铜藤壶礁岩重甲躯干 + 六足 + 左右可开合巨螯钳
    const shell = makeSolidPart("crabBody", mat);
    body.add(shell);
    for (const side of [-1, 1]) {
      const clawPivot = new THREE.Group();
      clawPivot.position.set(0.56 * side, 0.08, 0.34);
      const clawMesh = makeSolidPart("crabClaw", mat);
      if (side < 0) clawMesh.scale.x = -1; // 左右镜像对称巨螯（法线在 Toon DoubleSide/外向仍然饱满，或微调旋转）
      clawPivot.add(clawMesh);
      body.add(clawPivot);
      fins.push(clawPivot);
    }
    // 蟹目橘金微光（LAYER_FX）
    const eyeGlow = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), glowMat(0xffae52, 0.85));
    eyeGlow.position.set(0.24, 0.25, 0.45);
    eyeGlow.layers.set(LAYER_FX);
    const eyeGlowL = eyeGlow.clone();
    eyeGlowL.position.x = -0.24;
    eyeGlowL.layers.set(LAYER_FX);
    body.add(eyeGlow, eyeGlowL);
  } else if (!kun) {
    // 2. 雷纹海鳗妖：S 形盘曲深海鳞躯 + 背脊紫电鳍棘 + 两侧呼吸雷翼电弧（LAYER_FX）
    const eel = makeSolidPart("eelBody", mat);
    body.add(eel);
    wingArcs = new THREE.Group();
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const wing = new THREE.Mesh(
          new THREE.ConeGeometry(0.11 - i * 0.02, 0.62 - i * 0.1, 5),
          glowMat(i % 2 ? 0x66f2ff : 0xb47aff, 0.82)
        );
        wing.position.set(side * (0.28 + i * 0.06), 0.14 - i * 0.03, 0.32 - i * 0.38);
        wing.rotation.set(0.25, 0, -side * 1.18);
        wing.layers.set(LAYER_FX);
        wingArcs.add(wing);
        fins.push(wing);
      }
    }
    const hornSpark = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), glowMat(0xffe678, 0.92));
    hornSpark.position.set(0, 0.34, 0.72);
    hornSpark.layers.set(LAYER_FX);
    wingArcs.add(hornSpark);
    body.add(wingArcs);
  } else {
    // 3. 终极首领【黑潮化身·蚀脉鲲影】：
    // 一阶段：幽冥深渊黑潮旋涡底座 + 六条狂舞黑潮魔触须半掩鲲影；
    // 二阶段（a.nail.visible === true）：湛蓝金纹鲲鹏巨影破浪昂首，背脊显露赤红剧烈脉动的【蚀脉血阵钉】！
    kunCore = new THREE.Group();
    const kunMesh = makeSolidPart("kunpengAvatar", mat);
    kunCore.add(kunMesh);
    // 鲲鹏双翼流光金青灵脉边（LAYER_FX，二阶段大放光明）
    const wingTrim = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.55, 6), glowMat(0x6ef6ff, 0.35));
    wingTrim.rotation.x = -Math.PI / 2;
    wingTrim.position.set(0, 0.18, -0.05);
    wingTrim.layers.set(LAYER_FX);
    kunCore.add(wingTrim);
    kunCore.userData.wingTrim = wingTrim;
    body.add(kunCore);

    // 底部黑潮蚀脉旋涡环 + 六条多节幽冥触须（挂入 fins 驱动蠕动挥击）
    vortexGrp = new THREE.Group();
    vortexGrp.position.y = -0.58;
    const vOuter = new THREE.Mesh(new THREE.RingGeometry(1.35, 2.35, 28), glowMat(0x7c3eff, 0.62));
    vOuter.rotation.x = -Math.PI / 2;
    vOuter.layers.set(LAYER_FX);
    const vInner = new THREE.Mesh(new THREE.RingGeometry(0.45, 1.15, 24), glowMat(0x36145e, 0.78));
    vInner.rotation.x = -Math.PI / 2;
    vInner.position.y = 0.03;
    vInner.layers.set(LAYER_FX);
    vortexGrp.add(vOuter, vInner);
    body.add(vortexGrp);

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.35;
      const tentPivot = new THREE.Group();
      tentPivot.position.set(Math.cos(ang) * 1.18, -0.35, Math.sin(ang) * 1.18);
      tentPivot.rotation.y = -ang + Math.PI / 2;
      const tv = new VB()
        .cyl(0, 0.24, 0, 0.13, 0.21, 0.52, 0x26133e, 7, 0.24, 0, 0)
        .cyl(0, 0.68, 0.15, 0.08, 0.13, 0.48, 0x4c2478, 7, 0.48, 0, 0)
        .cone(0, 1.08, 0.38, 0.08, 0.42, 0x9b4eff, 6);
      const tm = tv.mesh(mat);
      tm.userData.sil = true;
      tentPivot.add(tm);
      tentPivot.userData.baseAng = ang;
      body.add(tentPivot);
      fins.push(tentPivot);
    }

    // 二阶段显露的核心弱点机制：【蚀脉血阵钉】（初始 nail.visible = false，由 foe-ai.js 二阶段置 true）
    const nailGrp = new THREE.Group();
    nailGrp.position.set(0, 0.52, -0.02);
    const nailSolid = makeSolidPart("bloodArrayNail", mat);
    nailSolid.scale.setScalar(1.18);
    const nailAura = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), glowMat(0xff2a44, 0.88));
    nailAura.position.y = 0.92;
    nailAura.layers.set(LAYER_FX);
    const bloodHalo = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.76, 6), glowMat(0xff344e, 0.85));
    bloodHalo.rotation.x = -Math.PI / 2;
    bloodHalo.position.y = 0.22;
    bloodHalo.layers.set(LAYER_FX);
    // 四道锁鲲血阵光链扎入鲲脊
    for (let c = 0; c < 4; c++) {
      const ca = (c * Math.PI) / 2 + Math.PI / 4;
      const chain = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.95), glowMat(0xff4258, 0.82));
      chain.position.set(Math.cos(ca) * 0.36, 0.42, Math.sin(ca) * 0.36);
      chain.lookAt(0, 0.88, 0);
      chain.layers.set(LAYER_FX);
      nailGrp.add(chain);
    }
    nailGrp.add(nailSolid, nailAura, bloodHalo);
    nailGrp.userData.aura = nailAura;
    nailGrp.userData.halo = bloodHalo;
    nailGrp.visible = false;
    body.add(nailGrp);
    nail = nailGrp;
  }

  // 修复左蟹螯负缩放法线朝向：直接给左侧蟹螯克隆翻转几何或使用旋转姿态，确保轮廓描边 100% 正常
  if (crab && fins[0]) {
    fins[0].children[0].scale.x = 1;
    fins[0].rotation.z = 0.14;
    fins[0].rotation.y = 0.36;
    fins[1].rotation.y = -0.36;
  }

  return { root, mat, body, fins, nail, crab, kunCore, vortexGrp, scale: 1, time: 0, flash: 0 };
}

export function animateMarine(a, dt, st) {
  a.time += dt;
  const strike = st.attack ? Math.sin(st.attack.t * Math.PI) : 0;
  const wind = st.wind || 0;
  const fallen = Math.min(1, st.dead || 0);
  const isKun = !!a.nail;
  const ph2 = isKun && a.nail.visible;

  a.body.position.y = (a.crab ? 0.44 : isKun ? (ph2 ? 1.46 : 1.12) : 0.68)
    + Math.sin(a.time * (isKun ? 2.8 : 4.2)) * 0.08 - fallen * 0.45 + strike * 0.24;
  a.body.rotation.z = fallen * Math.PI + Math.sin(a.time * 3.1) * (a.crab ? 0.04 : 0.075);
  a.body.rotation.x = wind * -0.28 + strike * 0.34;

  if (a.crab) {
    // 铁甲礁蟹：横向步足微摆 + 蓄力张螯、出击猛夹！
    for (let i = 0; i < a.fins.length; i++) {
      const side = i === 0 ? -1 : 1;
      a.fins[i].rotation.x = wind * -0.45 + strike * 0.88 + Math.cos(a.time * 7 + i) * 0.08;
      a.fins[i].rotation.y = -side * (0.32 + wind * 0.35 - strike * 0.52);
    }
  } else if (!isKun) {
    // 雷纹海鳗妖：躯干游弋 + 两侧紫电鳍翼高频震颤放电
    a.body.rotation.y = Math.sin(a.time * 6.5) * 0.14;
    for (let i = 0; i < a.fins.length; i++) {
      const side = i < 3 ? -1 : 1;
      a.fins[i].rotation.z = -side * (1.12 + Math.sin(a.time * 14 + i) * 0.24 + (wind + strike) * 0.35);
    }
  } else {
    // 黑潮化身·蚀脉鲲影：一阶段幽冥触须狂舞、鲲影半沉；二阶段鲲鹏完全浮现展翼，背脊血阵钉赤芒狂闪！
    if (a.vortexGrp) {
      a.vortexGrp.rotation.y = a.time * (ph2 ? 2.6 : 1.6);
      a.vortexGrp.scale.setScalar(ph2 ? 1.18 : 1.0 + Math.sin(a.time * 3.5) * 0.06);
    }
    if (a.kunCore) {
      a.kunCore.position.y = ph2 ? 0.18 + Math.sin(a.time * 3.4) * 0.08 : -0.26 + Math.sin(a.time * 2.4) * 0.05;
      a.kunCore.rotation.z = Math.sin(a.time * 2.8) * (ph2 ? 0.11 : 0.05);
      const wt = a.kunCore.userData.wingTrim;
      if (wt) {
        wt.material.opacity = ph2 ? 0.68 + Math.sin(a.time * 9) * 0.2 : 0.22;
        wt.rotation.z = -a.time * 1.8;
      }
    }
    for (let i = 0; i < a.fins.length; i++) {
      const tent = a.fins[i];
      const sway = Math.sin(a.time * 4.8 + i * 1.05);
      tent.rotation.x = (ph2 ? 0.42 : 0.12) + sway * 0.28 + strike * 0.65 - wind * 0.35;
      tent.rotation.z = Math.cos(a.time * 3.9 + i) * 0.22;
      tent.scale.setScalar(ph2 ? 0.78 : 1.08);
    }
    if (ph2 && a.nail.userData.aura) {
      const pulse = 0.85 + Math.sin(a.time * 12) * 0.28;
      a.nail.userData.aura.scale.setScalar(pulse);
      a.nail.userData.aura.rotation.y = a.time * 5;
      a.nail.userData.halo.rotation.z = -a.time * 4;
      a.nail.userData.halo.scale.setScalar(0.92 + Math.sin(a.time * 10) * 0.14);
    }
  }

  a.flash = Math.max(0, a.flash - dt * 6);
  a.mat.emissive.setScalar(a.flash * 0.64);
}
