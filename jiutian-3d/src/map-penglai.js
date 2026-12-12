// 海外蓬莱：主岛玉阶串联殿前、护礁台与渡口；两翼各自连通崖道和听潮孤礁。
import { THREE, VB, vcMat, glowMat, LAYER_FX } from "./gfx.js";
import { useEnv, C, rng, hash, sstep, vnoise, house, rock, pine, lanternPost, stall, terrainMesh } from "./kit.js";

const bounds = { x0: -32, x1: 32, z0: -34, z1: 32 };
const circles = [], boxes = [];
const edge = (x, z) => Math.min(
  Math.hypot(x / 21, (z + 3) / 25),
  Math.hypot((x + 12) / 9, (z + 22) / 9),
  Math.hypot((x - 18) / 6, (z - 8) / 5),
  Math.hypot((x + 17) / 7, (z + 8) / 8)
);
function groundH(x, z) {
  if (Math.abs(x) < 2.3 && z >= 17 && z < 25) return .32;
  const d = edge(x, z), cliff = sstep(-1, -10, z);
  const h = .36 + 1.2 * cliff + .55 * sstep(-10, -19, x) + .22 * vnoise(x * .32, z * .31);
  return h - (h + 1.4) * sstep(.91, 1.09, d);
}
const blocked = (x, z, fly) => !fly && groundH(x,z) < -.25;
function zoneOf(x,z) {
  if (z > 17) return "仙岛渡口";
  if (z < -19 && x < -7) return "海眼温泉";
  if (x < -11) return "听潮崖";
  if (z < -9) return "沧海殿";
  if (x > 13 && z > 3) return "东礁垂钓台";
  if (x > 6 && z < 1) return "剑阁坊市";
  return z > 5 ? "南岸护礁阵" : "蓬莱仙岛";
}
function color(x, z) {
  const n = hash(Math.floor(x * 2), Math.floor(z * 2));
  if (groundH(x, z) < 0) return n < .6 ? 0x427f84 : 0x539c9a;
  if (Math.abs(x) < 2.4 || Math.abs(z + 5) < 1.3 || Math.hypot(x, z - 10.5) < 5.6)
    return n > .6 ? 0xdddcd1 : 0xcdd8cf;
  if (edge(x,z) > .85 || z < -21) return n < .5 ? 0x769494 : 0x708184;
  return n > .5 ? 0x619c7b : 0x76aa83;
}

function build() {
  useEnv({ groundH, circles, boxes });
  const group = new THREE.Group(), town = new VB(), glow = new VB(), woods = new VB(), lights = [], R = rng(37043);
  const W = { group, herbs: [], petals: [], smoke: [], motes: [], anim: [], labels: [], lamps: [],
    altar: { x: 0, z: -8.5, r: 1.1 },
    portals: [{ x: 0, z: 22.8, r: 1.7, text: "乘舟返回望潮镇", to: "sea", at: { x: 7, z: 20.8, face: Math.PI } }] };
  group.add(terrainMesh(-36, 36, -38, 35, .5, groundH, color));
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshBasicMaterial({ color: 0x327995 }));
  ocean.rotation.x = -Math.PI / 2; ocean.position.y = -.34; ocean.layers.set(LAYER_FX); group.add(ocean);
  function circle(x,z,r,tint,alpha,ring = false) {
    const m = new THREE.Mesh(ring ? new THREE.RingGeometry(r - .09, r, 48) : new THREE.CircleGeometry(r, 40), glowMat(tint,alpha));
    m.position.set(x, groundH(x,z) + .17, z); m.rotation.x = -Math.PI / 2;
    m.layers.set(LAYER_FX); group.add(m); return m;
  }
  for (const [x,z,text,h] of [[0,22,"仙岛渡口"], [0,-13,"沧海殿",6], [-15.5,-6,"听潮崖"], [-18.5,-10.5,"听潮石桌"],
    [18.2,8.5,"东礁垂钓台"], [9.5,-4.5,"剑阁东廊 · 坊市"], [-14,-24.5,"海眼温泉"], [0,10.5,"南岸护礁大阵"]]) {
    W.labels.push({ x,z,text,y: groundH(x,z) + (h || 2.9) });
  }
  house(town,glow,0,-15.4,10,5,{ wallH: 3.2, windows: [-3.2,3.2], layers: 5, wall: C.plaster, roofA: 0x2e676d, roofB: 0x235365 });
  for (let i = 0; i < 14; i++) {
    const z = -3 - i * .57;
    town.box(0,groundH(0,z),z,4.8,.22,.57, i % 2 ? 0xede9d8 : 0xd3e0df);
  }
  for (const sign of [-1,1]) {
    for (const z of [-10,-4,5,16]) lanternPost(town,glow,lights,sign * 3.1,z,2.4);
    for (let i = 0; i < 5; ++i) town.boxB(sign * 1.95,0,18 + i * 1.5,.19,1.05,.19,C.woodD);
    for (let i = 0; i < 8; ++i) {
      const x = sign * (2.5 + i * 1.6);
      town.box(x,groundH(x,-5),-5,1.4,.09,2.1,0xe1e1d2);
    }
  }
  for (let i = 0; i < 16; ++i) town.box(0,.37,17 + i * .5,4.1,.14,.47,i % 2 ? C.woodL : C.wood);
  town.box(3,.02,22,1.4,.65,3.8,C.woodD).box(3,.38,22,1.24,.08,3.4,C.woodL);
  for (const x of [8,11.6,15.2]) stall(town,x,-7,x === 8 ? 0x168478 : 0x435674);
  town.cyl(-17.4,groundH(-17.4,-10)+.45,-10,.76,.57,.84,0xc0bca0,10);
  town.cyl(-17.4,groundH(-17.4,-10)+1.04,-10,.12,.2,.32,0x8e4b2a,8);
  town.box(19.1,groundH(18.2,8.5),8.5,3.8,.1,2.9,0xb2b5a8);
  town.box(19.5,1.42,9.4,.055,.055,3.25,C.woodL,-.19,-.82,0);
  town.box(20.65,.83,10.5,.016,1.48,.016,C.paper);
  circle(0,10.5,5,0x80efff,.68,true); circle(0,10.5,3,0xffdb85,.62,true);
  for (let i = 0; i < 8; ++i) {
    const a = i * Math.PI / 4, x = 5.2 * Math.cos(a), z = 10.5 + 5.2 * Math.sin(a);
    glow.box(x,groundH(x,z)+.16,z,.34,.14,.9,0xfcd990,0,-a,0);
  }
  // 泉眼周围留出两条岩缝；薄雾只在特效层浮动，不参与碰撞和描边。
  circle(-14,-24.5,3.6,0x66f6ed,.8);
  for (let i = 0; i < 12; ++i) {
    const a = i * Math.PI / 6;
    if (i % 3 !== 0) rock(woods, -14 + Math.cos(a)*3.6,-24.5 + Math.sin(a)*3.6,.85,R);
    const fog = new THREE.Mesh(new THREE.SphereGeometry(1,8,5),glowMat(0xe5ffff,.095));
    fog.layers.set(LAYER_FX); fog.scale.set(2.2,.48,1.6); group.add(fog);
    W.anim.push(t => fog.position.set(-14+2.5*Math.cos(a+t*.15),2.45+.54*Math.sin(a+t),-24.5+2.5*Math.sin(a+t*.15)));
  }
  for (let i = 0; i < 6; ++i) {
    const x = -9 + i * .45;
    woods.boxB(x,1.3,-28,.58,5+R()*1.5,1.8,C.rock2);
    glow.boxB(x,1.55,-27,.38,4.6+R(),.35, i % 2 ? 0xb3e7ec : 0x7ccbd9);
    W.motes.push([x,1.9,-26.5]);
  }
  for (let i = 0; i < 185; ++i) {
    const x = R()*49-24.5, z = R()*47-27;
    if (edge(x,z) > .94 || Math.abs(x)<5.8 || Math.abs(z+5)<4 || z < -16 || z > 1 && z < 14 && x > 0 || x < -11 && z < -7) continue;
    if (R() < .6) pine(woods,x,z,.65+R()*.7,R); else rock(woods,x,z,.35+R()*.6,R);
  }
  W.motes.push([0,.8,10.5],[-15.5,2.8,-6],[0,2,-9]);
  group.add(town.mesh(), woods.mesh(vcMat), new THREE.Mesh(glow.geo(), new THREE.MeshBasicMaterial({ vertexColors: true })));
  W.sun = new THREE.DirectionalLight(0xffefd6,2.4); W.sunDir = new THREE.Vector3(-.4,.7,.5).normalize();
  W.hemi = new THREE.HemisphereLight(0xd2ebff,0x748b89,1.45);
  group.add(W.sun,W.sun.target,W.hemi);
  for (const [x,y,z] of lights.slice(0,4)) {
    const l = new THREE.PointLight(0xffb564,4,6,1.7); l.position.set(x,y,z); group.add(l); W.lamps.push(l);
  }
  return W;
}
export const penglaiMap = { id: "penglai", name: "海外 · 蓬莱仙岛", sky: 0xbadfe6, bounds, circles, boxes, groundH, blocked, zoneOf,
  calm: ["仙岛渡口","剑阁坊市","听潮崖","沧海殿","海眼温泉"], spawn: { x: 0, z: -8.5, face: 0 },
  arrive: { x: 0, z: 22, face: Math.PI }, build };
