// 天机城：白玉星河横贯南市，北有天机阁，西北屋檐有一条登高小径。
import { THREE, VB, LAYER_FX, glowMat } from "./gfx.js";
import { C, hash, house, roof, wallSeg, bamboo, pine, lanternPost, jar, clamp, broad } from "./kit.js";
import { cityMap, bridge, dial, halo } from "./city-kit.js";
import { createPixelWaterMat } from "./pixel-tiles.js";

const jade = 0xe1e4d9, patina = 0x38666b, bronze = 0xb08c4e, slate = 0x223957;
const canal = (x,z) => Math.abs(z-7) < 1.6 && Math.abs(x) > 2.2 && Math.abs(x) < 11;
const height = (x,z) => clamp(Math.min(-x-6, x+19, -z-5, z+16),0,3);
const groundH = (x,z) => canal(x,z) ? -.54 : height(x,z);
function color(x,z) {
  const k = hash(x,z);
  if (canal(x,z)) return 0x3e8793;
  if (height(x,z)) return k < .5 ? 0x2f4f66 : 0x335974;
  if (z > 16 || Math.abs(x)>18.5 || z < -20) return k < .48 ? 0x619079 : 0x749c83;
  if (Math.abs(x)<2.5 || Math.abs(z)<2.5 || Math.hypot(x,z)<5) return k < .5 ? jade : 0xe9e8d7;
  return k < .5 ? 0xafbfc2 : 0xa6b6be;
}

function paint({W, group, stone, glow, lights, label, obstacle, circle, R}) {
  // 星盘上下层反转，中心留空给打坐角色；星轨淡化为不写深度的光带。
  W.altar = { x:0,z:0,r:1.65 };
  stone.cyl(0,.02,0,3.85,3.94,.10,patina,40)
    .cyl(0,.08,0,3.6,3.65,.06,jade,40).cyl(0,.115,0,2.32,2.34,.035,slate,32);
  dial(stone,0,.135,0,3.1,64,bronze,.085,.57);
  dial(glow,0,.155,0,1.94,12,0x78e8ff,.18,.33);
  halo(group,0,.16,0,2.32,0x6fd7ff);
  for (const s of [-1,1]) {
    const face = new VB(), r = s===1 ? 3.24 : 2.65;
    dial(face,0,0,0,r,48,s===1 ? bronze : jade,.33,.21);
    for (let i=0; i<8; i++) {
      const a = i*Math.PI/4;
      face.box(r*Math.sin(a),0,r*Math.cos(a),.42,.10,.51,patina,0,a)
        .blob(r*Math.sin(a),.11,r*Math.cos(a),.12,0xc4fcff);
    }
    const ring = face.mesh(undefined,false);
    group.add(ring);
    W.anim.push(t => { ring.position.y = .52+.12*s+.07*Math.sin(t*1.4+s); ring.rotation.y = s*t*.19; });
  }
  for (let i=0; i<3; i++) {
    const star = halo(group,0,1.6,0,2.72+i*.23,0x9af4ff,.045,.48);
    star.rotation.order = "YXZ"; star.rotation.x = .45 + i*.19;
    W.anim.push(t => { star.rotation.y = i*Math.PI/3+t*.18; });
  }
  // 周天观星巨盘升级：高空悬浮自转立体青铜白玉浑天双环与北极星核（高悬 y=3.35，完全不挡中央打坐视野与通行）
  const armOuter = new THREE.Group();
  armOuter.position.set(0, 3.35, 0);
  const aoV = new VB()
    ._push(new THREE.TorusGeometry(1.75, 0.055, 8, 36), 0, 0, 0, bronze)
    ._push(new THREE.TorusGeometry(1.62, 0.028, 6, 36), 0, 0, 0, jade);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    aoV.box(Math.cos(a) * 1.68, Math.sin(a) * 1.68, 0, 0.08, 0.14, 0.07, i % 3 === 0 ? C.gold : patina, 0, 0, a);
  }
  armOuter.add(aoV.mesh(undefined, false));
  const armInner = new THREE.Group();
  const aiV = new VB()
    ._push(new THREE.TorusGeometry(1.28, 0.045, 8, 32), 0, 0, 0, jade)
    ._push(new THREE.TorusGeometry(1.28, 0.045, 8, 32).rotateY(Math.PI / 2), 0, 0, 0, C.gold);
  armInner.add(aiV.mesh(undefined, false));
  const poleStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 1), glowMat(0xb8f8ff, 0.92));
  poleStar.layers.set(LAYER_FX);
  const poleHalo = new THREE.Mesh(new THREE.RingGeometry(0.30, 0.44, 24), glowMat(0x74e4ff, 0.66));
  poleHalo.layers.set(LAYER_FX);
  armInner.add(poleStar, poleHalo);
  armOuter.add(armInner);
  group.add(armOuter);
  W.anim.push(t => {
    armOuter.position.y = 3.35 + Math.sin(t * 1.5) * 0.10;
    armOuter.rotation.set(0.38, t * 0.28, 0.18);
    armInner.rotation.set(t * -0.52, t * 0.41, 0.32);
    poleHalo.rotation.z = -t * 1.8;
  });
  // 巨盘外沿四隅青铜星宿短柱（贴合外圈石阶，不加碰撞不挡路）
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4, px = Math.sin(a) * 3.72, pz = Math.cos(a) * 3.72;
    stone.cyl(px, 0.34, pz, 0.13, 0.17, 0.56, bronze, 8)
      .cyl(px, 0.64, pz, 0.18, 0.14, 0.08, jade, 8);
    glow.blob(px, 0.78, pz, 0.11, 0x9cf4ff);
  }
  label(0,-2.65,"周天观星巨盘 · 聚灵",3.2);
  W.motes.push([0,.4,0],[0,.6,-12]);

  // 环渠、玉桥与望星酒楼。楼顶四面铺瓦坡，不会将陆醉翁困在碰撞盒里。
  for (const s of [-1,1]) {
    const waterMat = createPixelWaterMat("pool");
    const water = new THREE.Mesh(new THREE.PlaneGeometry(9.15,3.48), waterMat);
    water.position.set(s*6.65,-.09,7); water.rotation.x = -Math.PI/2; water.layers.set(LAYER_FX); group.add(water);
    W.anim.push(t => { waterMat.uniforms.t.value = t + s * 0.5; });
    for (const zz of [5.28,8.72]) stone.box(s*6.6,-.18,zz,9.1,.43,.18,jade);
    obstacle(s*2.41,7,.18,4);
  }
  bridge(stone,glow,0,7,5,4);
  for (let i=0;i<8;i++) {
    const x = -6.1875-.375*i;
    stone.box(x,.375*(i+.79)-.1,-10, .39,.2,4,i%2 ? slate : patina);
  }
  for (const z of [-12.45,-7.55]) stone.box(-12.5,3,z,7,.18,.26,bronze);
  for (const x of [-15.6,-9.4]) for (const z of [-12,-8]) stone.blob(x,3.15,z,.18,C.gold);
  jar(stone,-13,-10.7); jar(stone,-13.4,-10.1); label(-12,-11,"望星楼 · 酒旗",2.6);

  // 天机阁重檐、九曜攒尖星辰宝顶和悬挂星辰的东西两廊。
  house(stone,glow,0,-17,9,5,{wall:jade, windows:[-3,3],roofA:patina,roofB:slate,layers:3});
  house(stone,glow,0,-17,6.4,3.4,{y:3.14,wall:jade,door:false,windows:[-2,0,2],roofA:patina,roofB:slate,noCollide:true,noBase:true});
  stone.cyl(0, 6.25, -17, 0.22, 0.42, 0.48, bronze, 8)
    .cyl(0, 6.72, -17, 0.06, 0.18, 0.66, C.gold, 8);
  glow.blob(0, 7.12, -17, 0.18, 0x9ef6ff);
  for (const sx of [-1, 1]) {
    stone.box(sx * 3.15, 5.75, -17, 0.24, 0.36, 0.28, C.gold, 0, 0, -sx * 0.35);
  }
  label(0,-15,"天机阁",6.5);
  for (const s of [-1,1]) {
    for (let j=0;j<5;j++) {
      const x = s*5.55, z = -13+j*2;
      stone.cyl(x,1.28,z,.17,.23,2.56,patina,8).cyl(x,.24,z,.38,.46,.48,jade,8);
      glow.blob(x,2.1,z+.38,.14,0xffdf8b); circle(x,z,.4);
    }
    roof(stone,s*5.55,2.56,-9,1.25,9,2,patina,slate);
    for (let i=0;i<5;i++) bamboo(stone,s*(16+R()),-16+i*3,R);
    wallSeg(stone,s*18,-21,s*18,15);
    wallSeg(stone,s*18,15,s*3,15);
    lanternPost(stone,glow,lights,s*3,13);
  }
  roof(stone,0,3.85,15,6,1.2,4,slate,patina);
  stone.box(0,3.57,15,6.5,.6,1.1,patina).box(0,3.58,15.59,2.35,.64,.12,C.gold);
  for (const x of [-2.83,2.83]) {
    stone.boxB(x,0,15,.6,3.4,.8,patina); obstacle(x,15,.6,.8);
  }
  label(0,15,"执律关 · 南郊",5);
  wallSeg(stone,-18,-21,18,-21);

  house(stone,glow,-12,-2.55,6.2,3.6,{windows:[-1.85,1.85],wall:0x9f4b35,roofA:0xbd8f48,roofB:0x815839});
  for (const x of [-14.6,-9.4]) lanternPost(stone,glow,lights,x,.45);
  // 万宝拍卖行鎏金招财高幌子（迎风微摆）
  stone.cyl(-8.7, 1.95, -0.55, 0.08, 0.10, 3.9, C.woodD, 8)
    .box(-8.05, 3.72, -0.55, 1.46, 0.10, 0.10, C.gold)
    .blob(-7.32, 3.72, -0.55, 0.11, C.gold);
  const shopBanner = new VB()
    .box(0, -0.06, 0, 0.74, 0.10, 0.06, C.gold)
    .box(0, -0.68, 0, 0.68, 1.18, 0.045, 0x8e2430)
    .box(0, -0.68, 0, 0.74, 1.06, 0.032, C.gold)
    .box(0, -0.68, 0, 0.58, 1.02, 0.052, 0x761d28)
    .cyl(0, -0.56, 0, 0.19, 0.19, 0.07, C.gold, 12, Math.PI / 2, 0, 0)
    .box(0, -0.56, 0, 0.11, 0.11, 0.08, 0x4ae09a, 0, 0, Math.PI / 4)
    .box(-0.22, -1.38, 0, 0.12, 0.28, 0.04, C.gold, 0, 0, 0.12)
    .box(0.22, -1.38, 0, 0.12, 0.28, 0.04, C.gold, 0, 0, -0.12)
    .mesh(undefined, false);
  shopBanner.position.set(-7.75, 3.66, -0.55);
  group.add(shopBanner);
  W.anim.push(t => {
    shopBanner.rotation.z = Math.sin(t * 2.1) * 0.09;
    shopBanner.rotation.y = Math.cos(t * 1.5) * 0.12;
  });
  label(-12,-1.5,"万宝拍卖行",3.95);
  // 阿萤的青竹伞与龟甲卦案。
  stone.cyl(14,1.17,4.6,.064,.082,2.34,C.wood,8).cone(14,2.55,4.6,1.56,.64,0x399681,12)
    .cone(14,2.84,4.6,.58,.24,0x92c5a5,12).box(14,.72,4.86,2.1,.16,.85,C.woodL)
    .cyl(14.42,1.01,4.85,.16,.14,.42,C.woodD,8).blob(13.65,.87,4.86,.2,0x635442,.54);
  for (const s of [-1,1]) stone.boxB(14+s*.72,0,4.86,.11,.7,.62,C.wood);
  for (let i=0;i<5;i++) stone.box(14.32+i*.05,1.23,4.85,.025,.49,.025,C.paper,0,0,.13*(2-i));
  obstacle(14,4.79,2.2,1);
  for (let i=0;i<5;i++) {
    const x = 8+R()*6, z = -4-i*2;
    broad(stone,x,z,.9+R()*.3,R,[0xf0b9c7,0xe19bab,0xfad1dc]); W.petals.push([x,3,z]);
  }
  for (let i=0;i<28;i++) pine(stone,(i%2 ? -1 : 1)*(10+R()*8),17+R()*14,.75+R()*.85,R);
  dial(stone,0,.015,23,5.4,48,0xbdc1a4,.4,.68);
  label(0,28,"城南 · 演星原",2.3);
  W.herbs.push({x:8,z:-9,kind:"red"},{x:-8,z:21,kind:"iron"});
}

export const tianjiMap = cityMap({
  id:"tianji", name:"中州 · 天机城", seed:4101, sky:0x92c9e7, bounce:0x749995,
  bounds:{x0:-19,x1:19,z0:-21,z1:32}, spawn:{x:0,z:11,face:Math.PI}, groundH,color,
  blocked:(x,z,fly)=>!fly && canal(x,z),
  zoneOf:(x,z)=>z>15 ? "演星原" : z<-8 ? (x < -7 ? "望星楼" : "天机阁") :
    x < -7 ? "万宝拍卖行" : x>9 ? "城东卦摊" : z>9 ? "执律关" : "周天观星台",
  calm:["天机阁","望星楼","万宝拍卖行","周天观星台","城东卦摊","执律关"]
},paint);
