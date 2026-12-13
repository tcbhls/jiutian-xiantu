// 云顶洞府：阵、泉、灵田、丹器房及归山门。只在本图挂载独占模型，随地图缓存一起释放。
import { THREE, VB, vcMat, glowMat, LAYER_FX } from "./gfx.js";
import { useEnv, C, rng, hash, sstep, house, pine, broad, rock, bamboo, lanternPost, terrainMesh } from "./kit.js";
import { getRuyiStageGeo } from "./ruyi-meshes.js";
import { getV080MeshGeo } from "./special-weapon-meshes.js";
import { getCh4MeshGeo } from "./ch4-meshes.js";
import { getCh5MeshGeo } from "./ch5-meshes.js";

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

// 六畦灵田：预建「嫩芽期 → 抽枝展叶期 → 四类成熟灵草专属立体植株（青灵草/赤阳草/寒灵花/层云千年灵芝）」，运行期仅切显隐零分配。
function field(W,x,z,v) {
  const base = new VB().box(0,0,0,2.84,.11,2.54,0x6e4e35);
  for (const rz of [-.65, 0, .65]) base.box(0,.065,rz,2.46,.045,.34,0x583c27);
  for (const d of [-1,1]) {
    base.box(0,.04,1.22*d,2.88,.18,.14,C.woodL).box(d*1.38,.04,0,.14,.18,2.44,C.woodL);
    for (const c of [-1,1]) base.box(d*1.38,.09,1.22*c,.20,.24,.20,0xd6d2c4);
  }
  const soil = base.mesh();
  const wetMat = glowMat(0x5ed6e8,.26);
  const wetOverlay = new THREE.Mesh(new THREE.PlaneGeometry(2.52,2.22),wetMat);
  wetOverlay.rotation.x = -Math.PI/2; wetOverlay.position.y = .092; wetOverlay.layers.set(LAYER_FX);
  wetOverlay.visible = false; soil.add(wetOverlay);

  const plant = new THREE.Group();
  const sproutVB = new VB(), growVB = new VB();
  const matVB = { herb: new VB(), redherb: new VB(), coldflower: new VB(), millennium_zhi: new VB() };
  for (const dz of [-.65,0,.65]) for (const dx of [-.82,0,.82]) {
    // 1. 嫩芽期（progress < 0.34）：破土翠绿双子叶嫩苗
    sproutVB.cyl(dx,.09,dz,.022,.034,.18,0x58a846,5)
      .box(dx-.065,.18,dz,.12,.032,.07,0x9ef06e,0,.2,.42)
      .box(dx+.065,.18,dz,.12,.032,.07,0x9ef06e,0,-.2,-.42);
    // 2. 抽枝期（0.34 <= progress < 0.85）：分枝青茎与舒展药叶
    growVB.cyl(dx,.22,dz,.032,.048,.44,0x3d8a42,6);
    for (const s of [-1,1]) {
      growVB.box(dx+.11*s,.24,dz,.24,.048,.13,0x7ed458,0,.25*s,s*.46)
        .box(dx+.08*s,.38,dz+.05*s,.20,.042,.11,0x9ce86c,0,-.3*s,s*.38);
    }
    growVB.blob(dx,.46,dz,.068,0xc8f79c,1);
    // 3A. 成熟【青灵草】：五叶丛生翠玉灵草 + 顶端凝露青珠
    matVB.herb.cyl(dx,.28,dz,.036,.054,.56,0x2f8a4c,6);
    for (let k=0;k<4;k++) {
      const a = k*Math.PI/2+.35;
      matVB.herb.box(dx+Math.cos(a)*.14,.30+(k%2)*.10,dz+Math.sin(a)*.14,.28,.048,.12,0x64e07a,0,-a,.42);
    }
    matVB.herb.blob(dx,.58,dz,.105,0xb8ffce,1.1);
    // 3B. 成熟【赤阳草】：暗金赤茎 + 四瓣盛放烈焰朱阳花冠
    matVB.redherb.cyl(dx,.27,dz,.038,.055,.54,0x7a3422,6);
    for (let k=0;k<4;k++) {
      const a = k*Math.PI/2;
      matVB.redherb.box(dx+Math.cos(a)*.13,.54,dz+Math.sin(a)*.13,.22,.055,.13,0xf24828,0,-a,.34);
    }
    matVB.redherb.blob(dx,.58,dz,.095,0xffe066,1);
    // 3C. 成熟【寒灵花】：冰蓝晶茎 + 六瓣剔透冰晶雪莲与霜蕊
    matVB.coldflower.cyl(dx,.27,dz,.034,.050,.54,0x347c8e,6);
    for (let k=0;k<6;k++) {
      const a = k*Math.PI/3;
      matVB.coldflower.cone(dx+Math.cos(a)*.13,.55,dz+Math.sin(a)*.13,.075,.20,k%2?0x88e8ff:0xd8fbff,4,-a);
    }
    matVB.coldflower.blob(dx,.58,dz,.085,0xffffff,1);
    // 3D. 成熟【千年灵芝】：苍褐曲柄 + 双层紫金祥云瑞芝伞盖（层云金边！）
    matVB.millennium_zhi.cyl(dx,.20,dz,.052,.072,.40,0x6a3420,7,.14,0,-.12)
      .cyl(dx+.03,.38,dz,.24,.20,.085,0x9e2438,10,.10)
      .cyl(dx+.03,.41,dz,.26,.25,.032,0xf0be4e,10,.10)
      .cyl(dx-.05,.49,dz+.03,.16,.13,.072,0xb82c42,9,-.08)
      .cyl(dx-.05,.52,dz+.03,.178,.17,.026,0xffe27a,9,-.08);
  }
  const stage1 = sproutVB.mesh(), stage2 = growVB.mesh();
  const mature = {
    herb: matVB.herb.mesh(),
    redherb: matVB.redherb.mesh(),
    coldflower: matVB.coldflower.mesh(),
    millennium_zhi: matVB.millennium_zhi.mesh()
  };
  plant.add(stage1, stage2, mature.herb, mature.redherb, mature.coldflower, mature.millennium_zhi);

  const halo = new THREE.Mesh(new THREE.RingGeometry(1.12,1.21,22),glowMat(0xffef92,.86));
  halo.rotation.x = -Math.PI/2; halo.layers.set(LAYER_FX);
  soil.position.set(x,.04,z); plant.position.set(x,.1,z); halo.position.set(x,.13,z);
  soil.visible = plant.visible = halo.visible = false;
  W.group.add(soil,plant,halo);
  for (const d of [-1,1]) v.box(x+1.32*d,.15,z-1.17,.12,.32,.12,C.woodD);

  function setStage(cropId, progress, wet) {
    wetOverlay.visible = !!wet;
    if (!cropId) return;
    const isS1 = progress < .34, isS2 = progress >= .34 && progress < .85, isM = progress >= .85;
    stage1.visible = isS1;
    stage2.visible = isS2;
    for (const k in mature) mature[k].visible = isM && (k === cropId || (!mature[cropId] && k === "herb"));
    const subScale = isS1 ? (.65 + progress * 1.1) : isS2 ? (.82 + (progress - .34) * .42) : 1.04;
    plant.scale.set(1, subScale, 1);
  }
  return { soil, plant, halo, setStage };
}

/** 按武器 ID 构造陈列架上的真实 3D 传世神兵实体（缓存共享 Blender 流形几何） */
function createRackWeaponMesh(weaponId, ruyiStage = 6, actorMat) {
  const wrap = new THREE.Group();
  const addGeo = (geo, { y = .96, rx = -Math.PI / 2, ry = 0, rz = 0, sc = .92, shared = true } = {}) => {
    const m = new THREE.Mesh(geo, actorMat);
    m.userData.sharedGeo = shared;
    m.castShadow = true;
    m.position.y = y; m.rotation.set(rx, ry, rz); m.scale.setScalar(sc);
    wrap.add(m);
    return m;
  };
  switch (weaponId) {
    case "w_ruyi":
      addGeo(getRuyiStageGeo(ruyiStage), { y: 1.02, rx: -Math.PI / 2, sc: .88, shared: false });
      break;
    case "w_likun_saber":
      addGeo(getV080MeshGeo("duanyueSaber", false), { y: .88, rx: -Math.PI / 2, sc: .78 });
      break;
    case "w_qingming":
      addGeo(getV080MeshGeo("qingmingSword", false), { y: .92, rx: -Math.PI / 2, sc: .88 });
      break;
    case "w_bihai":
      addGeo(getV080MeshGeo("bihaiSword", false), { y: .92, rx: -Math.PI / 2, sc: .88 });
      break;
    case "w_wuya_box":
      addGeo(getV080MeshGeo("wuyaBoxBody", false), { y: 1.04, rx: 0, sc: .85 });
      break;
    case "w_longhun_staff":
      addGeo(getV080MeshGeo("longhunStaff", false), { y: .96, rx: -Math.PI / 2, sc: .86 });
      break;
    case "w_zhenhai_gauntlet":
      addGeo(getV080MeshGeo("zhenhaiGauntlet", false), { y: 1.12, rx: 0, sc: 1.25 });
      break;
    case "w_pojun":
      addGeo(getCh4MeshGeo("pojunSword", false), { y: .92, rx: -Math.PI / 2, sc: .86 });
      break;
    case "w_shoumen_spear":
      addGeo(getCh4MeshGeo("shoumenSpear", false), { y: .86, rx: -Math.PI / 2, sc: .76 });
      break;
    case "w_huangsha_blades": {
      const m1 = addGeo(getCh4MeshGeo("fenshaScimitar", false), { y: .94, rx: -Math.PI / 2, rz: .22, sc: .82 });
      m1.position.x = -.05;
      const m2 = addGeo(getCh4MeshGeo("fenshaScimitar", false), { y: .94, rx: -Math.PI / 2, rz: -.22, sc: .82 });
      m2.position.x = .05;
      break;
    }
    case "w_xuelian":
    default:
      addGeo(getCh5MeshGeo("xuelianBlade", false), { y: .94, rx: -Math.PI / 2, sc: .88 });
      break;
  }
  const baseGlow = new THREE.Mesh(new THREE.RingGeometry(.11,.17,14), glowMat(0xffe484,.82));
  baseGlow.rotation.x = -Math.PI / 2; baseGlow.position.y = .56; baseGlow.layers.set(LAYER_FX);
  wrap.add(baseGlow);
  return wrap;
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
  // 聚灵阵心上方高挑【八角飞檐聚灵凉亭】（四根朱漆细柱立于 r=3.79 外圈，彻底避开 r=2.0 打坐阵眼交互与视线！）
  for (const sx of [-1,1]) for (const sz of [-1,1]) {
    const px = sx * 2.68, pz = sz * 2.68;
    v.cyl(px,.12,pz,.24,.28,.24,0xdcd8ca,8)
      .cyl(px,1.92,pz,.11,.13,3.42,0x7e2824,8)
      .box(px,3.52,pz,.34,.18,.34,C.gold);
  }
  v.cyl(0,3.62,0,3.55,3.72,.14,C.woodD,8,0,Math.PI/8,0)
    .cone(0,4.16,0,4.15,.98,0x2b586a,8,Math.PI/8)
    .cyl(0,4.55,0,1.92,2.05,.16,C.gold,8,0,Math.PI/8,0)
    .cone(0,5.08,0,2.35,.96,0x356c80,8,Math.PI/8)
    .blob(0,5.64,0,.22,C.gold,1.2);
  light.blob(0,5.82,0,.14,0x9ef9ff,1);
  // 悬崖观云白玉栏杆（东侧与东南远景崖畔，远离传送阵与交互通路）
  for (let i=0;i<7;i++) {
    const a = -.55 + i * .22, rx = Math.cos(a) * 14.3, rz = Math.sin(a) * 13.4;
    v.box(rx,.48,rz,.22,.96,.22,0xe6e4da).blob(rx,1.02,rz,.14,C.gold,.9);
    if (i<6) {
      const a2 = -.55 + (i+1) * .22, nx = Math.cos(a2) * 14.3, nz = Math.sin(a2) * 13.4;
      const mx = (rx+nx)*.5, mz = (rz+nz)*.5, len = Math.hypot(nx-rx,nz-rz), yaw = Math.atan2(nx-rx,nz-rz);
      v.box(mx,.76,mz,.12,.10,len,0xdedbd0,0,yaw).box(mx,.36,mz,.12,.14,len,0xcfcBC0,0,yaw);
    }
  }
  for (const s of [-1,1]) {
    for (const z of [-5,7.4]) lanternPost(v,light,lamps,2.2*s,z);
    broad(v,s*6.4,-8.6,1.25,R,[C.peachA,C.peachB,C.peachC]);
    W.petals.push([s*6.4,3,-8.6]); W.motes.push([1.7*s,.4,0]);
    v.box(8+s*2.45,.92,2.2,.22,1.84,.30,C.woodD).box(8+s*2.45,1.86,2.2,.32,.12,.38,C.gold)
      .blob(8+s*2.45,1.98,2.2,.12,C.gold,1.1);
  }
  // 精雕三足双耳鎏金丹鼎 (8,-2)、赤铜铁砧铸剑地火炉 (11,-1.6) 与叠石引竹【云露灵泉】(-8,7.8)
  for (let k=0;k<3;k++) {
    const a = k * Math.PI * 2 / 3 + .3;
    v.cyl(8+Math.cos(a)*.46,.22,-2+Math.sin(a)*.46,.09,.07,.44,0x344645,6);
  }
  v.cyl(8,.62,-2,.66,.50,.72,0x3d5452,10).cyl(8,1.01,-2,.70,.73,.14,C.gold,10)
    .cone(8,1.28,-2,.62,.42,0x46605e,10).blob(8,1.52,-2,.13,C.gold,1.1);
  for (const d of [-1,1]) v.box(8+d*.74,.92,-2,.22,.34,.12,C.gold);
  light.cyl(8,1.06,-2,.64,.64,.04,0xff9d4b,10).cyl(8,.32,-2,.42,.52,.06,0xff6828,8);

  v.box(11,.54,-1.6,1.42,1.06,1.22,0x4e4446).box(11,1.12,-1.6,1.58,.15,1.38,0x6e6264)
    .cyl(11,1.52,-1.85,.28,.36,.72,0x3e3638,8).box(12.05,.36,-1.45,.46,.52,.32,0x363a42);
  light.box(11,.62,-.97,1.04,.55,.09,0xff742e).cyl(11,1.88,-1.85,.22,.22,.05,0xff9438,8);
  W.smoke.push([8,1.56,-2],[11,1.92,-1.85],[-8,.48,7.9]);
  circles.push({x:8,z:-2,r:.7},{x:11,z:-1.6,r:.8},{x:-8,z:7.8,r:1.15});

  v.cyl(-8,.14,7.8,1.34,1.44,.32,0xb6c0b8,14).cyl(-8,.31,7.8,1.38,1.34,.08,0xdce2da,14)
    .blob(-8.85,.48,8.55,.46,0x879690,.95).blob(-8.45,.72,8.72,.34,0x96a6a0,1.1)
    .cyl(-8.42,.74,8.28,.07,.07,.86,0x5ea668,7,1.18,.45,0);
  light.cyl(-8,.29,7.8,1.16,1.16,.045,0x72ebe6,14)
    .cyl(-8.12,.52,7.96,.045,.065,.46,0xb8ffff,6,.22,0,-.18);
  const springRipples = [0,1].map(idx => {
    const rp = new THREE.Mesh(new THREE.RingGeometry(.22,.28,20), glowMat(0xc8ffff,.68));
    rp.rotation.x = -Math.PI/2; rp.position.set(-8,.33,7.8); rp.layers.set(LAYER_FX);
    group.add(rp); return rp;
  });
  W.anim.push(t => {
    springRipples.forEach((rp, idx) => {
      const ph = ((t * .55 + idx * .5) % 1);
      rp.scale.setScalar(.55 + ph * 3.1);
      rp.material.opacity = .65 * (1 - ph);
    });
  });

  // 【神兵陈列剑架】：双层红木雕金龙脊架，按玩家已收集的传世神兵真实挂载 3D 武器实体！
  v.box(8,.26,2.2,5.16,.36,.58,C.wood).box(8,.48,2.2,4.96,.10,.46,C.gold)
    .box(8,1.22,2.12,4.96,.14,.14,C.woodD).box(8,1.72,2.10,4.82,.10,.12,C.gold);
  boxes.push({x0:5.52,x1:10.48,z0:1.92,z1:2.48});
  const rackMat = vcMat;
  W.blades = Array.from({length:11},(_,i)=>{
    const slot = new THREE.Group();
    const ped = new VB().cyl(0,.52,0,.13,.16,.08,C.woodD,8).mesh();
    slot.add(ped);
    slot.position.set(5.80 + i * .44, 0, 2.26);
    slot.visible = false;
    let curKey = "", weaponNode = null;
    slot.userData.setWeapon = (weaponId, ruyiStg = 6) => {
      const key = weaponId === "w_ruyi" ? `w_ruyi_${ruyiStg}` : (weaponId || "default");
      if (key === curKey) return;
      curKey = key;
      if (weaponNode) {
        slot.remove(weaponNode);
        weaponNode.traverse(n => { if (n.isMesh && !n.userData.sharedGeo) n.geometry?.dispose(); });
      }
      weaponNode = createRackWeaponMesh(weaponId, ruyiStg, rackMat);
      slot.add(weaponNode);
    };
    slot.userData.setWeapon("w_pojun", 6);
    group.add(slot);
    return slot;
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
