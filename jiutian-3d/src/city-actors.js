// 第四章特色灵兽与三大首领高精 3D 建模（融合本机 Blender 5.3 流形网格，沿用角色材质、受击闪白与遮挡剪影绑定）。
import { THREE, VB, makeActorMat, glowMat, LAYER_FX } from "./gfx.js";
import { makeWolf, makeHumanoid } from "./actors.js";
import { getCh4MeshGeo } from "./ch4-meshes.js";
import { getCh5MeshGeo } from "./ch5-meshes.js";

function attach(vb, parent, mat) {
  const part = vb.mesh(mat);
  part.userData.sil = true; parent.add(part); return part;
}

function attachSharedGeo(geoName, parent, mat) {
  const m = new THREE.Mesh(getCh4MeshGeo(geoName, false), mat);
  m.castShadow = true;
  m.userData.sil = true;
  m.userData.sharedGeo = true;
  parent.add(m);
  return m;
}

function replaceHumanoidHead(a, geoName) {
  const old = a.head.children[0];
  if (old) {
    a.head.remove(old);
    old.traverse(n => { if (n.isMesh && !n.userData.sharedGeo) n.geometry?.dispose(); });
  }
  if (a.eyes) a.eyes.visible = false;
  if (a.mouth) a.mouth.visible = false;
  return attachSharedGeo(geoName, a.head, a.mat);
}

export function makeFireCrow() {
  const root = new THREE.Group(), body = new THREE.Group(), mat = makeActorMat();
  body.position.y = 1.22; root.add(body);
  const v = new VB().blob(0,0,0,.31,0x471929,.8).blob(0,.13,.24,.23,0x2d1926)
    .box(0,.08,.51,.16,.13,.26,0xffb63f,.19)
    .box(0,-.07,-.48,.28,.09,.67,0xc54226,-.13);
  const wings = [];
  for (const s of [-1,1]) {
    v.blob(s*.12,.19,.403,.047,0xffee73).box(.16*s,0,-.46,.16,.075,.7,0xf07225,0,-.25*s)
      .box(s*.08,.34,.17,.08,.28,.1,0xfe5917,-.41);
    const wing = new VB().box(.46*s,0,0,.82,.11,.34,0x562233);
    for (let i=0;i<7;i++) {
      wing.box((.31+.12*i)*s,-.025,-.19,.16,.074,.63+i*.04,i%2 ? 0xa32619 : 0xff6f27,0,-s*.38)
        .box((.42+.13*i)*s,-.02,-.48-i*.02,.14,.085,.17,0xffc147,0,-s*.38);
    }
    wings.push(attach(wing,body,mat));
  }
  attach(v,body,mat);
  return { root,body,mat,wings,clock:0,scale:1.08,flash:0 };
}

export function animateFireCrow(a,dt,st) {
  a.clock += dt;
  const dead=Math.min(1,st.dead || 0), launch=Math.sin(Math.PI*Math.min(1,st.attack?.t || 0));
  const flap=Math.sin(a.clock*(st.speed ? 15 : 9))*.49+.17+(st.wind || 0)*.6-launch*.62;
  a.wings[0].rotation.z=-flap; a.wings[1].rotation.z=flap;
  a.body.position.y=(1.23+.085*Math.sin(a.clock*4)+.5*(st.wind||0)-.7*launch)*(1-dead)+.12;
  a.body.rotation.set(.58*launch-.19*(st.hurt||0),0,1.5*dead);
  a.flash=Math.max(0,a.flash-dt*6); a.mat.emissive.setScalar(.86*a.flash);
}

export function makeBeastKing() {
  const a = makeWolf("alpha");
  a.body.scale.setScalar(a.scale = 2.65);
  attachSharedGeo("beastKingArmor", a.torso, a.mat);
  attachSharedGeo("beastKingHorns", a.head, a.mat);
  // 裂山妖王熔岩赤瞳与背脊火脉微光（挂 LAYER_FX）
  const glow = new THREE.Group();
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), glowMat(0xffe058, 0.95));
    eye.position.set(sx * 0.11, 0.11, 0.22);
    eye.layers.set(LAYER_FX);
    glow.add(eye);
  }
  a.head.add(glow);
  const fireAura = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.42, 16), glowMat(0xff641e, 0.56));
  fireAura.rotation.x = -Math.PI / 2;
  fireAura.position.y = 0.03;
  fireAura.layers.set(LAYER_FX);
  a.torso.add(fireAura);
  return a;
}

/** 赤焰裂谷首领【炎魔 · 焚心】：黑曜熔岩裂纹魔躯 + 盘曲冲天火角魔首 + 裸露三千年地心火髓核心 */
export function makeYanmoBoss() {
  const a = makeHumanoid("ironpuppet", {
    big: 1.88,
    skin: 0x2c181d,
    skin2: 0xff621e,
    robe: 0x3b191e,
    robe2: 0xff7828,
    armor: 0x26151a,
    sash: 0xd96824,
    pants: 0x241418,
    weapon: "blades",
    blade: 0xff9e2c,
    pose: "ready"
  });
  replaceHumanoidHead(a, "yanmoHead");
  attachSharedGeo("yanmoTorso", a.chest, a.mat);
  // 胸口裸露的三千年地心火髓辉光核 + 双肩火山熔岩火苗（挂 LAYER_FX）
  const heart = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 1), glowMat(0xffe86e, 0.94));
  heart.position.set(0, 0.23, 0.25);
  heart.layers.set(LAYER_FX);
  const heartHalo = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.17, 16), glowMat(0xff5e1a, 0.78));
  heartHalo.position.set(0, 0.23, 0.24);
  heartHalo.layers.set(LAYER_FX);
  a.chest.add(heart, heartHalo);
  for (const sx of [-1, 1]) {
    const vent = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.18, 6), glowMat(0xff7824, 0.82));
    vent.position.set(sx * 0.38, 0.50, 0);
    vent.layers.set(LAYER_FX);
    a.chest.add(vent);
  }
  return a;
}

/** 白骨荒漠首领【古战场统帅 · 枯骨将军】：青铜古战盔骷髅首 + 白骨肋甲残披风 + Blender 鬼火方天画戟 */
export function makeKuguGeneral() {
  const a = makeHumanoid("boss", {
    noSprite: true,
    big: 1.46,
    skin: 0xe2d7b8,
    skin2: 0x9e9276,
    robe: 0x2c342f,
    robe2: 0x98824c,
    sash: 0x76643a,
    pants: 0x232824,
    armor: 0x343e38,
    armorKind: "royal",
    pauldron: 0x3e4a42,
    cape: 0x3a2622,
    beard: 0,
    fullBeard: 0,
    scar: 0,
    weapon: "spear",
    special: "kugu",
    blade: 0x6bffb8,
    pose: "guard"
  });
  replaceHumanoidHead(a, "kuguHead");
  // 胸前古战甲破损处显露的森白肋骨与幽绿冥火魂核
  const ribs = new VB();
  for (let i = 0; i < 3; i++) {
    const ry = 0.14 + i * 0.065;
    ribs.box(-0.08, ry, 0.152, 0.11, 0.024, 0.026, 0xe8dec0, 0, 0.22, -0.14)
      .box(0.08, ry, 0.152, 0.11, 0.024, 0.026, 0xe8dec0, 0, -0.22, 0.14);
  }
  attach(ribs, a.chest, a.mat);
  const soulCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), glowMat(0x6bffb8, 0.88));
  soulCore.position.set(0, 0.21, 0.145);
  soulCore.layers.set(LAYER_FX);
  a.chest.add(soulCore);
  for (const sx of [-1, 1]) {
    const eyeFire = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), glowMat(0x7affc4, 0.96));
    eyeFire.position.set(sx * 0.072, 0.21, 0.175);
    eyeFire.layers.set(LAYER_FX);
    a.head.add(eyeFire);
  }
  return a;
}

function attachSharedCh5Geo(geoName, parent, mat) {
  const m = new THREE.Mesh(getCh5MeshGeo(geoName, false), mat);
  m.castShadow = true;
  m.userData.sil = true;
  m.userData.sharedGeo = true;
  parent.add(m);
  return m;
}

function replaceHumanoidHeadCh5(a, geoName) {
  const old = a.head.children[0];
  if (old) {
    a.head.remove(old);
    old.traverse(n => { if (n.isMesh && !n.userData.sharedGeo) n.geometry?.dispose(); });
  }
  if (a.eyes) a.eyes.visible = false;
  if (a.mouth) a.mouth.visible = false;
  return attachSharedCh5Geo(geoName, a.head, a.mat);
}

/** 第五章屠阵台首领【屠阵魔将 · 厉沧】：Blender 5.3 血色龙鳞重甲 + 双角魔将铁箍苍发头 + 碎阵重血戟 */
export function makeLicangBoss() {
  const a = makeHumanoid("licang", {
    big: 1.44,
    robe: 0x341c28,
    robe2: 0x9e3228,
    sash: 0xd9a23b,
    pants: 0x24141c,
    armor: 0x641c26,
    armorKind: "royal",
    pauldron: 0x76222c,
    cape: 0x38121b,
    weapon: "spear",
    special: "licang",
    blade: 0xf25e40,
    pose: "guard"
  });
  replaceHumanoidHeadCh5(a, "licangHead");
  attachSharedCh5Geo("licangArmor", a.chest, a.mat);
  for (const sx of [-1, 1]) {
    const eyeGlow = new THREE.Mesh(new THREE.OctahedronGeometry(0.030, 0), glowMat(0xff5236, 0.96));
    eyeGlow.position.set(sx * 0.082, 0.20, 0.185);
    eyeGlow.layers.set(LAYER_FX);
    a.head.add(eyeGlow);
  }
  const footAura = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.50, 18), glowMat(0xff4c38, 0.52));
  footAura.rotation.x = -Math.PI / 2;
  footAura.position.y = 0.03;
  footAura.layers.set(LAYER_FX);
  a.body.add(footAura);
  return a;
}

/** 第五章终极首领【魔渊之主 · 血影魔君】：2.5D 血煞尊主高精像素精灵本体 + 背后自转 3D 九幽血莲金魔环与二阶段法相 + 3D 绯烟血莲刃 */
export function makeBloodLordBoss() {
  const a = makeHumanoid("blood_lord", {
    big: 1.64,
    robe: 0x2c1226,
    robe2: 0xd9a03b,
    inner: 0x6e102e,
    sash: 0xa41c42,
    cape: 0x1e0b1a,
    weapon: "saber",
    special: "xuelian",
    blade: 0xff5c86,
    sheath: null,
    pose: "ready"
  });
  // 3D 冠冕与披肩纳入精灵降级体素集合（精灵就绪后自动隐藏，避免套在 2.5D 精灵脸上；精灵未就绪时仍完整呈现）
  const crown = replaceHumanoidHeadCh5(a, "bloodLordCrown");
  const mantle = attachSharedCh5Geo("bloodLordMantle", a.chest, a.mat);
  const extraBody = [crown, mantle];
  for (const sx of [-1, 1]) {
    const eyeGlow = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), glowMat(0xff2e58, 0.96));
    eyeGlow.position.set(sx * 0.078, 0.205, 0.182);
    eyeGlow.layers.set(LAYER_FX);
    a.head.add(eyeGlow);
    extraBody.push(eyeGlow);
  }
  if (a.pixelSprite) {
    for (const m of extraBody) {
      a.pixelSprite.bodyMeshes.push(m);
      if (a.pixelSprite.active) m.visible = false;
    }
  }
  // 背后悬浮九幽血莲鎏金魔环 + 二阶段觉醒万魂血日外轮
  const dharmaG = new THREE.Group();
  dharmaG.position.set(0, 0.36, -0.24);
  const wheel = attachSharedCh5Geo("bloodLordWheel", dharmaG, a.mat);
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.50, 0.62, 24), glowMat(0xffca62, 0.68));
  halo.layers.set(LAYER_FX);
  const phase2 = new THREE.Group();
  const p2Ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.94, 28), glowMat(0xff2a5a, 0.78));
  const p2Torus = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.022, 6, 28), glowMat(0xffd86e, 0.88));
  p2Ring.layers.set(LAYER_FX); p2Torus.layers.set(LAYER_FX);
  phase2.add(p2Ring, p2Torus);
  phase2.visible = false;
  dharmaG.add(halo, phase2);
  a.chest.add(dharmaG);
  a.dharmaWheel = { g: dharmaG, wheel, halo, phase2 };
  return a;
}
