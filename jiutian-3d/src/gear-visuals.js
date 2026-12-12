// 中州装备的轻量挂件。只给新角色实例挂节点，不写入原有网格缓存或美术动作表。
// 实体与主角共用材质，流光走特效层；换装时由角色树统一回收。
import { THREE, VB, LAYER_FX, glowMat } from "./gfx.js";

const gold = 0xf3c167, ivory = 0xffecb3, red = 0xc13f24, jade = 0x64e2c0;
function solid(A, host, shape) {
  const m = shape.mesh(A.mat);
  m.userData.sil = true;
  host.add(m);
  return m;
}
function luminous(host, shape, alpha = .84) {
  const mat = glowMat(0xffffff,alpha); mat.vertexColors = true;
  const m = shape.mesh(mat,false);
  m.layers.set(LAYER_FX);
  host.add(m);
  return m;
}

// 青冥的副剑有独立显隐动画，双刃则常驻左腕，不复用青冥的动作开关。
function mountTwin(A, parts) {
  const main = A.weapon?.isMesh ? A.weapon : A.weapon?.children.find(o=>o.isMesh);
  if (A.offhandSword || !main?.geometry || !A.foreL) return;
  main.userData.sil = true;
  const left = A.foreL.children.find(o=>o.isGroup && Math.abs(o.position.y+.235)<.01);
  const handle = new THREE.Group();
  (left || A.foreL).add(handle);
  if (!left) handle.position.set(0,-.235,.015);
  const blade = new THREE.Mesh(main.geometry,A.mat);
  blade.name = "fensha_left";
  blade.userData.sharedGeo = blade.userData.sil = true;
  handle.add(blade);
  parts.twin = handle;
  // 弧形刀尖和赤金护手独立合批，不修改原兵刃顶点。
  for (const host of [A.weapon,handle]) {
    solid(A,host,new VB()
      .box(0,.13,1.07,.052,.09,.18,gold,-.55)
      .box(0,.21,1.18,.034,.048,.15,ivory,-.78)
      .box(0,-.058,.6,.065,.02,.76,ivory)
      .box(0,0,.18,.255,.055,.06,gold)
      .blob(0,.06,.18,.051,red));
  }
}

function rodFire(A,parts) {
  const band = new VB(), spiral = new VB();
  for (const z of [-.48,1.02]) {
    band.cyl(0,0,z,.069,.069,.088,red,10,Math.PI/2);
    for (const sign of [-1,1]) band.cyl(0,0,z+sign*.042,.072,.072,.016,gold,10,Math.PI/2);
    for (let i=0;i<12;++i) {
      const a = i*Math.PI/6;
      spiral.blob(.105*Math.sin(a),.105*Math.cos(a),z+.012*i-.066,.024,i%3?0xff7421:ivory);
    }
    spiral.blob(0,.11,z+.09,.045,gold).blob(0,.114,z+.13,.03,ivory);
  }
  for (let i=0;i<21;++i) {
    const a = i*.82;
    spiral.box(.043*Math.sin(a),.043*Math.cos(a),-.3+.056*i,.033,.018,.045,i%4 ? 0xff7828 : ivory,.24,0,-a);
  }
  solid(A,A.weapon,band);
  parts.rod = luminous(A.weapon,spiral);
}

function mountRelic(A,kind) {
  const g = new THREE.Group();
  g.name = kind;
  A.body.add(g);
  const r = {kind,g};
  if (kind === "starchart") {
    const chart = new VB(), stars = new VB();
    chart.cyl(0,0,0,.19,.165,.046,0x2a3c66,12)
      .cyl(0,.027,0,.2,.2,.018,gold,12)
      .cyl(0,.039,0,.174,.174,.012,0x27436f,12);
    for (let i=0;i<8;++i) {
      const a=i*Math.PI/4, x=Math.sin(a), z=Math.cos(a);
      chart.box(.148*x,.054,.148*z,.028,.012,.05,ivory,0,a);
      stars.blob(.61*x,.12*Math.cos(a),.61*z,i%2 ? .021 : .035,i%2 ? 0x91ceff : ivory);
    }
    for (let i=0;i<36;++i) {
      const a = i*Math.PI/18;
      stars.box(.61*Math.sin(a),.12*Math.cos(a),.61*Math.cos(a),.046,.009,.008,0x78b8ff,0,a);
    }
    solid(A,g,chart);
    luminous(g,new VB().blob(0,.14,0,.065,ivory)
      ._push(new THREE.TorusGeometry(.126,.008,4,16),0,.14,0,0x80bbff,.9));
    r.orbit = luminous(A.body,stars,.78);
  } else if (kind === "qingqi") {
    solid(A,g,new VB().cyl(0,0,0,.017,.019,.77,0x735133,6)
      .box(.11,.33,0,.28,.026,.035,gold)
      .blob(0,.4,0,.036,jade).blob(0,-.39,0,.03,gold));
    const cloth = new VB().box(.12,-.16,0,.2,.34,.027,0x157068)
      .box(.12,-.015,0,.21,.035,.032,gold)
      .box(.12,-.17,0,.096,.096,.032,gold,0,0,Math.PI/4)
      .box(.12,-.17,0,.054,.054,.038,jade,0,0,Math.PI/4);
    for (const side of [-1,1]) cloth.box(.12+.06*side,-.38,0,.085,.17,.025,0x168379,0,0,.14*side);
    r.cloth = solid(A,g,cloth); r.cloth.position.y = .313;
    r.light = luminous(g,new VB().blob(.12,.14,.024,.04,jade));
  } else if (kind === "firefly") {
    const frame = new VB().cyl(0,.14,0,.058,.16,.074,0x326a61,6)
      .cyl(0,.098,0,.152,.15,.022,gold,6).cyl(0,-.098,0,.139,.108,.038,gold,6)
      .cyl(0,-.19,0,.023,.036,.13,red,6)
      ._push(new THREE.TorusGeometry(.072,.011,4,12),0,.209,0,gold);
    for (let i=0;i<6;i++) {
      const a = i*Math.PI/3;
      frame.cyl(Math.cos(a)*.119,0,Math.sin(a)*.119,.012,.012,.2,0xb0712f,5);
    }
    solid(A,g,frame);
    r.light = luminous(g,new VB().cyl(0,0,0,.102,.096,.18,0xffda63,6)
      .blob(0,0,0,.078,ivory).blob(-.18,-.05,.08,.019,jade).blob(.16,.13,.06,.023,ivory));
  } else if (kind === "furnace") {
    const cane = new VB().cyl(0,-.04,0,.028,.02,.91,0x994125,7)
      .cyl(0,-.47,0,.038,.035,.085,gold,7).cyl(0,.36,0,.058,.05,.11,gold,7)
      .box(.063,.39,0,.18,.061,.07,0xab522e)
      .cyl(.142,.33,0,.039,.028,.14,0xc66f32,7)
      .blob(0,.466,0,.074,0x9a3619);
    for (let i=0;i<5;i++) cane.cyl(0,.21-.105*i,0,.032,.032,.02,gold,7);
    solid(A,g,cane);
    r.light = luminous(g,new VB().blob(0,.49,0,.067,0xff7028,1.4)
      .blob(0,.564,0,.028,ivory,1.6));
  }
  return r;
}

export function mountCityGear(A,over) {
  const L = over || A.look;
  if (!L || A.cityGear || !(L.cityRelic || L.special === "fensha" || L.rodStage === 5)) return;
  const parts = A.cityGear = {t:0};
  if (L.special === "fensha") mountTwin(A,parts);
  if (L.rodStage === 5 && A.weapon) rodFire(A,parts);
  if (L.cityRelic && !A.relic) A.relic = parts.relic = mountRelic(A,L.cityRelic);
  stepCityGear(A,null,0);
}

export function stepCityGear(A,P,dt) {
  const parts = A?.cityGear;
  if (!parts) return;
  const t = parts.t += dt;
  if (parts.twin) {
    const i = P?.atkI ?? -1, swing = i < 0 ? 0 : Math.sin(Math.min(1,P.atkT/.17)*Math.PI);
    parts.twin.visible = !(P?.medT > 0) && A.weapon.visible;
    parts.twin.rotation.set(.47-swing*.79,-.31+swing*(i%2 ? 1.1 : -.78),-.2+swing*1.18);
  }
  if (parts.rod) parts.rod.rotation.z = t*3.1;
  const r = parts.relic;
  if (!r) return;
  const bob = Math.sin(t*2.6)*.047;
  if (r.orbit) {
    r.g.position.set(-.48,.99+bob,-.1); r.g.rotation.y = t*1.35;
    r.orbit.position.y = 1.1+bob; r.orbit.rotation.y = -t*1.6;
  } else if (r.cloth) {
    r.g.position.set(.46,1.33+bob,-.16); r.g.rotation.z = -.14;
    r.cloth.rotation.set(Math.sin(t*3.8)*.21,Math.cos(t*3.1)*.26,Math.sin(t*4)*.1);
  } else if (r.kind === "firefly") {
    r.g.position.set(-.48,1.34+bob,.09); r.g.rotation.y = Math.sin(t*1.6)*.47;
  } else {
    r.g.position.set(.5,1+bob,-.18); r.g.rotation.z = -.2 + bob*.55;
  }
  if (r.light) r.light.material.opacity = .78+Math.sin(t*4.3)*.18;
}
