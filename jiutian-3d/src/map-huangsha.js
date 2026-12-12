// 黄沙城：东门外的白骨沙丘渐高，沿布幡、断轮和鬼灯可辨认古战场的行进方向。
import { VB, THREE, LAYER_FX, glowMat } from "./gfx.js";
import { C, sstep, vnoise, hash, stall, jar, barrel, crate, rock } from "./kit.js";
import { cityMap, halo, dial } from "./city-kit.js";

const sand = 0xdaae71, clay = 0xae734c, bone = 0xeee0b8, ink = 0x302831, poison = 0x6dffc1;
const groundH = (x,z) => sstep(1,8,x)*(.22+1.33*vnoise(x*.17,z*.19));
function color(x,z) {
  const h = hash(x,z);
  if (x < 0) return h < .4 ? 0x9c7557 : 0xa5815b;
  if (Math.hypot(x-20,z+13) < 7.5) return h < .5 ? 0x704545 : 0x78534e;
  return h < .3 ? sand : h < .74 ? 0xe3bb79 : 0xe5bf84;
}

function camel(v, x, z) {
  v.box(x,1.16,z,1.6,.64,.69,0xac7245).box(x,1.42,z,1.4,.32,.79,0x963833)
    .box(x+.86,1.58,z,.32,1.1,.36,0xaf7545,0,0,-.4)
    .box(x+1.25,2.15,z,.68,.32,.35,0xbd8955).box(x+1.48,2.05,z,.32,.24,.32,0xd8aa71);
  for (const s of [-1,1]) {
    v.blob(x+s*.41,1.52,z,.43,0xb98047,1.45)
      .box(x+1.24,2.21,z+s*.18,.08,.07,.025,ink)
      .cone(x+1.06,2.37,z+s*.12,.075,.19,0x96603d)
      .box(x,1.19,z+s*.39,.48,.48,.2,C.woodD).box(x,1.35,z+s*.4,.55,.14,.23,C.woodL);
    for (const k of [-1,1]) {
      const u=x+s*.63, w=z+k*.24;
      v.box(u,.57,w,.17,1.14,.16,0xb47d4b).box(u+.04,.085,w,.27,.17,.2,C.woodD);
    }
  }
}

function wreck(v,x,z,face) {
  const wagon = new VB().box(0,.55,0,1.66,.22,2.21,C.woodD).box(.82,.98,0,.14,.79,2.15,C.woodL);
  for (const s of [-1,1]) {
    wagon.box(.52*s,.43,2,.1,.1,2.1,C.woodD,.18);
    for (let i=0;i<12;i++) {
      const a=i*Math.PI/6;
      wagon.box(s,.62+.69*Math.cos(a),.69*Math.sin(a),.17,.13,.39,C.wood,a)
        .box(s,.62,0,.09,1.25,.08,C.woodD,a*.5);
    }
  }
  v.add(wagon,x,groundH(x,z)-.25,z,face,.13,.34);
}

function paint({ W, group, stone, glow, R, label, obstacle, circle, lights }) {
  // 西城垣和两座夯土望楼，中间留出贯通鬼市的门洞。
  function wall(x,z,w,d) {
    stone.boxB(x,-.22,z,w,3.4,d,clay).box(x,2.98,z,w+.12,.33,d+.12,sand);
    for (let i=.55;i<Math.max(w,d);i+=1.48) {
      stone.boxB(w>d ? x-w/2+i : x,3.13,w<d ? z-d/2+i : z,.78,.64,.78,clay);
    }
    obstacle(x,z,w,d);
  }
  wall(-21,0,1.3,27); wall(-10.5,-13.5,22,1.3); wall(-10.5,13.5,22,1.3);
  for (const s of [-1,1]) {
    wall(0,8.5*s,1.5,11);
    stone.boxB(0,0,3.8*s,2.35,4.6,2.36,clay).box(0,4.52,3.8*s,2.7,.36,2.7,sand);
    obstacle(0,3.8*s,2.35,2.36);
    for (const k of [-1,1]) {
      stone.blob(1.14*k,3.25,3.75*s,.73,bone,.91)
        .box(1.67*k,3.34,3.75*s,.13,.17,.56,ink)
        .box(1.2*k,3.71,4.65*s,.3,.23,1.55,bone,-.32*s);
    }
  }
  stone.box(0,3.7,0,1.7,.74,6.35,C.woodD);
  for (let i=-4;i<=4;i++) stone.cyl(1,3.56,.51*i,.21,.025,.85-.08*Math.abs(i),bone,5);
  label(0,0,"枯骨关",5);
  // 鬼灯巷。灯焰与布幡随风摇动，木架、货堆和夯土墙均合批。
  for (let i=0;i<5;i++) {
    const x=-18+i*3.6, z=i%2 ? -6.3 : -4.6;
    stall(stone,x,z,[0x772938,0x34384e,0x6a3653][i%3]);
    crate(stone,x+1,z+1.4); jar(stone,x-.8,z+1.3);
    stone.boxB(x,0,z+1.4,.12,3.75,.12,C.woodD);
    const flagV = new VB();
    for (let j=0;j<8;j++) {
      const h=.72+R()*.38;
      flagV.box(j*.16,-h*.5,Math.sin(j)*.1,.17,h,.05,j===1 ? C.gold : 0x943528);
    }
    const flag=flagV.mesh(undefined,false); flag.position.set(x,3.72,z+1.4); group.add(flag);
    W.anim.push(t=>{ flag.rotation.y=.36*Math.sin(t*2.6+i); flag.rotation.z=.09*Math.cos(t*3.1-i); });
    for (const side of [-1,1]) {
      const u=x+1.2, w=side*7.2;
      stone.boxB(u,0,w,.14,2.74,.14,ink).box(u,2.61,w-side*.41,.15,.14,1.12,ink)
        .box(u,2.37,w-side*.78,.46,.14,.46,ink).box(u,1.73,w-side*.78,.36,.08,.36,ink);
      glow.cyl(u,2.04,w-side*.78,.23,.21,.55,poison,8); circle(u,w,.18);
      if (i===1 || i===3) lights.push([u,1.92,w-side*.84,poison]);
    }
  }
  for (let i=0;i<6;i++) { barrel(stone,-18+.7*i,4); crate(stone,-18+.75*i,-10); }
  camel(stone,-5,6.3); obstacle(-4.7,6.3,2.5,.85);
  label(-11,-4.5,"鬼灯巷 · 黄沙黑市",3.8);
  W.motes.push([-11,1,-5],[-16,1,6]);

  // 古道分叉处的巨兽肋骨和战车残骸；遗物拾取后只隐藏弯刀，不影响再入城。
  for (let i=0;i<6;i++) {
    const x=6+1.37*i, z=8.5, y=groundH(x,z)-.32, h=1.85-.13*i;
    for (const s of [-1,1]) {
      const b=z+2*s;
      stone.box(x,y+h*.49,b,.33,h*1.31,.35,bone,-.23*s)
        .box(x,y+h*1.31,b-.53*s,.3,h,.28,bone,-.78*s)
        .box(x,y+h*1.72,b-1.37*s,.19,1.2,.22,bone,-1.37*s);
      circle(x,b,.28);
    }
  }
  for (const [x,z,a] of [[7,-7,1.3],[18,7,2.8],[24,13,1.6]]) { wreck(stone,x,z,a); circle(x,z,1.3); }
  label(11,5,"白骨荒漠 · 古战场",3.6);
  const blade = new VB().box(0,.94,0,.48,.07,.08,C.gold).box(0,1.17,0,.085,.46,.1,C.woodD)
    .box(0,.67,0,.18,.56,.055,0xbec0ba).box(.075,.21,0,.16,.5,.05,0xe8dfc6,0,0,.31);
  W.aguBlade=blade.mesh(); W.aguBlade.position.set(11,groundH(11,3),3); W.aguBlade.rotation.z=-.34;
  group.add(W.aguBlade);
  const relic=halo(group,11,groundH(11,3)+.13,3,.75,0xffd24c,.1);
  W.anim.push(t=>{relic.visible=W.aguBlade.visible; relic.material.opacity=.55+.28*Math.sin(t*3);});

  // 密窟半掩在东北侧红岩中。场心及其南侧留给鬼火巨戟和沙兵阵列。
  for (let i=0;i<18;i++) {
    const a=-1.86+i*.22, x=20+Math.sin(a)*7, z=-13-Math.cos(a)*6.5;
    const y=groundH(x,z), h=3+R()*4;
    stone.cyl(x,y+h*.4,z,1.27,1.82,h,i%2 ? 0x784137 : 0x713b3c,6); circle(x,z,1.45);
  }
  for (const s of [-1,1]) {
    const x=20+s*3.24,z=-17,y=groundH(x,z);
    stone.boxB(x,y-.3,z,1.42,4.7,1.62,ink); circle(x,z,.94);
    glow.box(x,y+2,z+.86,.31,2.66,.16,0xe74132);
  }
  stone.box(20,5.1,-17,8.4,1.5,1.88,ink);
  label(20,-17,"血煞暗桩密窟",6.1);
  dial(glow,20,groundH(20,-13)+.12,-13,2.48,28,0xdf382e,.12,.53);
  W.smoke.push([17,3,-16],[23,3,-16]);
  for (let i=0;i<25;i++) rock(stone,4+R()*28,15+R()*4,.7+R()*.84,R);
  // 风沙薄带仅移动一个合批对象，避免每帧重建粒子。
  const grit=new VB();
  for (let i=0;i<220;i++) grit.box(R()*39-4,1.55+R()*3.2,R()*39-21,.45+R()*1.7,.04,.05,0xffffff);
  const drift=new THREE.Mesh(grit.geo(),glowMat(0xffdc8d,.24)); drift.layers.set(LAYER_FX); group.add(drift);
  W.anim.push(t=>{ const p=t*.47%1; drift.position.x=p*14-7; drift.material.opacity=.26*Math.sin(Math.PI*p); });
  W.herbs.push({x:6,z:4,kind:"iron"},{x:23,z:-3,kind:"red"},{x:10,z:-14,kind:"copper"});
}

export const huangshaMap = cityMap({
  id:"huangsha",name:"西域 · 黄沙城",seed:4103,sky:0xdeb387,bounce:0xbc8053,
  bounds:{x0:-22,x1:31,z0:-23,z1:20},spawn:{x:-13,z:9,face:Math.PI},groundH,color,
  blocked:()=>false,
  zoneOf:(x,z)=>x < -1 ? "黄沙黑市 · 鬼灯巷" : x < 2 ? "枯骨关" :
    Math.hypot(x-20,z+13) < 8 ? "血煞暗桩密窟" : "白骨荒漠",
  calm:["黄沙黑市 · 鬼灯巷","枯骨关"]
},paint);
