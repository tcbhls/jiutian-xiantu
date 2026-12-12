// 第四章特色灵兽与三大首领高精 3D 建模（融合本机 Blender 5.3 流形网格，沿用角色材质、受击闪白与遮挡剪影绑定）。
import { THREE, VB, makeActorMat, glowMat, LAYER_FX } from "./gfx.js";
import { makeWolf, makeHumanoid } from "./actors.js";
import { getCh4MeshGeo } from "./ch4-meshes.js";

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
