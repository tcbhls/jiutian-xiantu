// 云顶洞府：阵、泉、灵田、丹器房及归山门。只在本图挂载独占模型，随地图缓存一起释放。
import { THREE, VB, glowMat, LAYER_FX } from "./gfx.js";
import { useEnv, C, rng, hash, sstep, house, pine, broad, rock, bamboo, lanternPost, terrainMesh } from "./kit.js";

export const TOWN_GATE = { x: -4.5, z: 10.5 };
export const BEDS = [[-10,-2],[-6.5,-2],[-10,1.5],[-6.5,1.5],[-10,5],[-6.5,5]];
export const SEATS = [[-2.4,-6.3],[2.4,-6.3],[5,-6.6],[-5,-6.6],[3.8,3.5],[-3.8,3.5],[6.6,4.8]];
const bounds = { x0:-19, x1:19, z0:-18, z1:18 }, boxes = [], circles = [];
const edge = (x,z) => Math.hypot(x/16,z/15);
const groundH = (x,z) => -.05 * sstep(.77,.86,edge(x,z)) - 6 * sstep(.92,1.08,edge(x,z));
const blocked = (x,z) => edge(x,z) > .91;
const zones = ["云顶洞府","红袖静室","引露灵田","丹器房","聚灵阵心","归山门"];
function zoneOf(x,z) {
  return zones[z > 8 ? 5 : z < -5 ? 1 : x < -4 ? 2 : x > 5 ? 3 : Math.hypot(x,z) < 3 ? 4 : 0];
}
function color(x,z) {
  const r = hash(Math.floor(x*2),Math.floor(z*2));
  if (edge(x,z) > .86) return r < .5 ? 0x758588 : 0x84a39e;
  if (Math.abs(x) < 1.65 || Math.abs(z + 1) < 1.25 || Math.hypot(x,z) < 2.9)
    return r < .45 ? 0xc1cab5 : 0xe3dbc6;
  return r < .5 ? 0x73a97a : 0x619869;
}

// 阵符同一图只建一次，切档只切换可见性，不往传送表添加可绕过筑基校验的入口。
export function homeSeal(W, x, z, r, tint) {
  const seal = new THREE.Group();
  seal.position.set(x,.09,z);
  W.group.add(seal);
  for (const k of [1,.68]) {
    const m = new THREE.Mesh(new THREE.RingGeometry(r*(k-.045), r*k, 40), glowMat(tint,.85));
    m.rotation.x = -Math.PI/2; m.layers.set(LAYER_FX); seal.add(m);
  }
  const strokes = new VB();
  for (let i=0; i<8; i++) {
    const a = Math.PI*i/4;
    for (const t of [.78,.88]) strokes.box(Math.sin(a)*t*r,0,Math.cos(a)*t*r,r*.23,.032,r*.05,i%2 ? C.gold : tint,0,a);
  }
  const marks = strokes.mesh(new THREE.MeshBasicMaterial({vertexColors:true}), false);
  marks.layers.set(LAYER_FX); seal.add(marks);
  W.anim.push(t => { seal.rotation.y = t*.22; });
  return seal;
}

// 幼苗高度、药色与成熟花冠由时钟映射，不在逐帧更新中重建模型。
function field(W,x,z,v) {
  const base = new VB().box(0,0,0,2.8,.1,2.5,0x846144);
  for (const d of [-1,1]) {
    base.box(0,.03,1.2*d,2.8,.16,.12,C.woodL).box(d*1.36,.03,0,.12,.16,2.4,C.woodL);
  }
  const soil = base.mesh(), leaf = new VB(), buds = new VB();
  for (const dz of [-.65,0,.65]) for (const dx of [-.82,0,.82]) {
    leaf.cyl(dx,.26,dz,.036,.055,.56,0x3d853f,5);
    for (const s of [-1,1]) leaf.box(dx+.111*s,.29,dz,.28,.075,.16,0x9fce62,0,.28,s*.53);
    buds.blob(dx,.57,dz,.138,0xffffff,1,0);
  }
  const plant = leaf.mesh(), flowers = buds.mesh(new THREE.MeshBasicMaterial({color:0xffffff}),false);
  plant.add(flowers);
  const halo = new THREE.Mesh(new THREE.RingGeometry(1.12,1.19,18),glowMat(0xffef92,.84));
  halo.rotation.x = -Math.PI/2; halo.layers.set(LAYER_FX);
  soil.position.set(x,.04,z); plant.position.set(x,.1,z); halo.position.set(x,.13,z);
  soil.visible = plant.visible = halo.visible = false;
  W.group.add(soil,plant,halo);
  for (const d of [-1,1]) v.box(x+1.32*d,.15,z-1.17,.12,.32,.12,C.woodD);
  return {soil,plant,flowers,halo};
}

function build() {
  useEnv({groundH,boxes,circles});
  const group = new THREE.Group(), v = new VB(), light = new VB(), lamps = [], R = rng(71235);
  const W = {group,herbs:[],petals:[],smoke:[],motes:[],anim:[],labels:[],lamps:[],altar:{x:0,z:0,r:2},
    portals:[{x:0,z:10.5,r:1.8,text:"下山 · 青云镇",to:"town",at:{...TOWN_GATE,face:Math.PI}}]};
  group.add(terrainMesh(-20,20,-19,19,.5,groundH,color));
  homeSeal(W,0,0,2.32,0x6fefef);
  homeSeal(W,0,10.5,1.46,0xf9cc82);
  const sign = (x,z,text,y=2.3) => W.labels.push({x,y,z,text});
  sign(0,-9.3,"红袖静室",5.2); sign(0,-1.45,"聚灵阵心",1.65); sign(-8.4,-3.8,"引露灵田",1.65);
  sign(-8.1,7.7,"云露灵泉"); sign(0,10.5,"归山门"); sign(8,-3.7,"丹器房",4.3); sign(8,2.5,"神兵陈列架");
  house(v,light,0,-9.6,9,4,{wallH:2.85,windows:[-3,3],roofA:0x315667,roofB:0x244456});
  house(v,light,8.35,-4.85,5,3,{windows:[-1.58,1.58],roofA:0x653e48,roofB:0x864b3d});
  W.beds = BEDS.map(([x,z])=>field(W,x,z,v));
  for (const s of [-1,1]) {
    for (const z of [-5,7.4]) lanternPost(v,light,lamps,2.2*s,z);
    broad(v,s*6.4,-8.6,1.25,R,[C.peachA,C.peachB,C.peachC]);
    W.petals.push([s*6.4,3,-8.6]); W.motes.push([1.7*s,.4,0]);
    v.box(8+s*2.2,.81,2.2,.19,1.62,.26,C.woodD).box(8+s*2.2,1.65,2.2,.26,.1,.34,C.gold);
  }
  // 两臂抱月的药鼎、火塘与水池。
  v.cyl(8,.52,-2,.65,.48,.85,0x445857,8).cyl(8,.99,-2,.69,.72,.14,C.gold,8);
  for (const d of [-1,1]) v.box(8+d*.72,.91,-2,.22,.32,.12,C.gold);
  light.cyl(8,1.07,-2,.56,.56,.03,0xff9d4b,10);
  v.box(11,.52,-1.6,1.35,1.02,1.16,0x5c5251).box(11,1.09,-1.6,1.5,.13,1.32,0x75696a);
  light.box(11,.6,-.99,1,.53,.08,0xe97736);
  W.smoke.push([8,1.08,-2],[11,1.25,-1.6],[-8,.45,7.9]);
  circles.push({x:8,z:-2,r:.7},{x:11,z:-1.6,r:.8},{x:-8,z:7.8,r:1.15});
  v.cyl(-8,.12,7.8,1.27,1.35,.3,0xa7b1a9,12);
  light.cyl(-8,.28,7.8,1.09,1.09,.045,0x79dcd7,12);
  // 每收一柄神兵点亮一枚剑印。
  v.box(8,.34,2.2,4.6,.4,.5,C.wood).box(8,1.2,2.2,4.5,.14,.12,C.woodD);
  boxes.push({x0:5.65,x1:10.35,z0:1.94,z1:2.46});
  W.blades = Array.from({length:11},(_,i)=>{
    const m = new VB().box(0,1,0,.105,1,.08,0xe2ffff).cone(0,1.58,0,.09,.18,0xb5e4ed,4)
      .box(0,.68,0,.28,.09,.1,C.gold).mesh();
    m.position.set(6.15+i*.37,0,2.35); m.visible=false; group.add(m); return m;
  });
  for (let i=0;i<60;i++) {
    const a=i*2.4, x=Math.sin(a)*14.05,z=Math.cos(a)*13.2;
    if (Math.abs(x)<4.2 || (x<0 && z>5)) continue;
    if(i%5===0) pine(v,x,z,.83+R()*.42,R);
    else if(i%3===0) bamboo(v,x,z,R);
    else rock(v,x,z,.3+R()*.84,R);
  }
  const clouds = new VB();
  for(let i=0;i<48;i++) clouds.blob(Math.cos(i*2.4)*18,-3.4-R(),Math.sin(i*2.4)*17,3+R()*3,0xf3faff,.41,1);
  const mist=clouds.mesh(new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.72,depthWrite:false}),false);
  mist.layers.set(LAYER_FX); W.anim.push(t=>{mist.rotation.y=t*.008;});
  group.add(v.mesh(),light.mesh(new THREE.MeshBasicMaterial({vertexColors:true}),false),mist);
  W.sun = new THREE.DirectionalLight(0xffebd4,2.4); W.sunDir = new THREE.Vector3(-.4,.8,.5).normalize();
  W.hemi = new THREE.HemisphereLight(0xb8e5ff,0x738f97,1.5);
  group.add(W.sun,W.sun.target,W.hemi);
  for(const p of lamps) {
    const l = new THREE.PointLight(0xffcb80,4,5,1.7); l.position.set(...p); group.add(l); W.lamps.push(l);
  }
  return W;
}
export const abodeMap = { id:"abode",name:"云顶洞府",sky:0xb6dbe9,bounds,circles,boxes,groundH,blocked,zoneOf,calm:zones,
  spawn:{x:0,z:6.2,face:Math.PI},arrive:{x:0,z:7.8,face:Math.PI},build };
