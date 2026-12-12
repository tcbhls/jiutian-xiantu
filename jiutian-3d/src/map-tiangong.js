// 天工城：总炉南街与北郊裂谷由三座铆铁桥连接，桥下熔河不可徒步涉渡。
import { THREE, VB, LAYER_FX, glowMat } from "./gfx.js";
import { C, house, crate, barrel, rock, hash, sstep, vnoise } from "./kit.js";
import { cityMap, bridge, dial, halo } from "./city-kit.js";

const iron = 0x363038, soot = 0x241f27, copper = 0xbb6339, fire = 0xff912e;
const pi = Math.PI, lanes = [-13,0,13];
const lava = (x,z) => Math.abs(z+11)<2.25 && lanes.every(lane=>Math.abs(x-lane)>2);
function groundH(x,z) {
  if (lava(x,z)) return -.66;
  return sstep(-15,-23,z)*(.32+.72*vnoise(x*.26,z*.21));
}
function color(x,z) {
  const h = hash(x,z);
  if (lava(x,z)) return 0xc23d13;
  if (z < -13.5) return h < .25 ? 0x6b3a35 : h < .56 ? 0x764137 : 0x84493b;
  if (Math.abs(x)<2.4 || Math.abs(z-3)<1.8) return h < .51 ? 0x8e7163 : 0x917869;
  return h < .52 ? 0x6a5852 : 0x705954;
}

function waterwheel(W,x,z) {
  const v = new VB();
  for (let i=0;i<16;i++) {
    const a = i*pi/8, u = Math.cos(a), w = Math.sin(a);
    v.box(u*1.76,w*1.76,0,.3,.69,.52,iron,0,0,a)
      .box(u*1.95,w*1.95,0,.36,.13,.75,copper,0,0,a)
      .box(u*.89,w*.89,0,1.72,.11,.14,C.woodD,0,0,a);
  }
  v.cyl(0,0,0,.32,.32,.84,copper,10,pi/2);
  const wheel = v.mesh(); wheel.position.set(x,1.88,z);
  W.group.add(wheel); W.anim.push(t=>{wheel.rotation.z = -.48*t;});
}

function paint({W,stone,glow,lights,circle,obstacle,group,label,R}) {
  // 炉膛中空，四根风管引火至铸坊；旋转火环与喷焰独立于地面碰撞。
  const rim = new VB();
  for (let i=0;i<24;i++) {
    const a = i*pi/12, x = Math.sin(a), z = Math.cos(a);
    rim.box(2.32*x,.29,2.32*z,.68,.58,.67,iron,0,a)
      .box(2.25*x,.64,2.25*z,.64,.13,.44,i%3 ? copper : C.gold,0,a)
      .box(2.14*x,1.12,2.14*z,.58,.86,.44,i%2 ? soot : iron,0,a)
      .box(2.12*x,1.61,2.12*z,.62,.14,.8,copper,0,a);
    if (i%3===0) {
      rim.box(2.36*x,1.15,2.36*z,.25,1.21,.14,copper,0,a);
      glow.box(2.46*x,1.15,2.46*z,.11,.68,.1,fire,0,a);
    }
  }
  stone.add(rim,0,0,0); circle(0,0,2.6);
  // 三千年地火总炉巨鼎升级：四足饕餮赤铜鼎腿 + 东西双立巨鼎耳 + 喷薄升腾火星环（全部收在原 2.6 碰撞圆内）
  for (let i = 0; i < 4; i++) {
    const a = i * pi / 2 + pi / 4, lx = Math.sin(a) * 2.38, lz = Math.cos(a) * 2.38;
    stone.box(lx, 0.92, lz, 0.56, 0.62, 0.48, copper, 0, a)
      .box(lx * 1.03, 0.38, lz * 1.03, 0.42, 0.76, 0.42, iron, 0, a)
      .box(lx * 1.05, 1.02, lz * 1.05, 0.32, 0.18, 0.54, C.gold, 0, a);
    glow.blob(lx * 1.08, 0.98, lz * 1.08, 0.09, fire);
  }
  for (const sx of [-1, 1]) {
    stone.box(sx * 2.24, 2.08, -0.34, 0.22, 0.86, 0.18, copper)
      .box(sx * 2.24, 2.08, 0.34, 0.22, 0.86, 0.18, copper)
      .box(sx * 2.26, 2.52, 0, 0.26, 0.18, 0.92, C.gold);
  }
  glow.cyl(0,1.36,0,2,2,.13,0xe74716,28);
  const fireV = new VB();
  for (let i=0;i<22;i++) {
    const x = R()*2.4-1, z = R()*2.4-1, h = .58+R()*1.83;
    fireV.cone(x,h*.36,z,.23+R()*.35,h,i%2 ? fire : 0xffdf5f,5);
  }
  const flame = new THREE.Mesh(fireV.geo(), new THREE.MeshBasicMaterial({vertexColors:true}));
  flame.position.y = 1.45; group.add(flame);
  const sparksV = new VB();
  for (let i = 0; i < 18; i++) {
    const a = i * pi / 9, rr = 0.55 + (i % 3) * 0.48, yy = (i % 5) * 0.42;
    sparksV.blob(Math.cos(a) * rr, yy, Math.sin(a) * rr, 0.065 + (i % 2) * 0.03, i % 2 ? 0xffe478 : fire);
  }
  const emberSparks = new THREE.Mesh(sparksV.geo(), glowMat(0xffbe4a, 0.88));
  emberSparks.layers.set(LAYER_FX);
  emberSparks.position.y = 1.85;
  group.add(emberSparks);
  const ring = halo(group,0,1.8,0,2.23,fire,.14);
  W.anim.push(t=>{
    flame.rotation.y = t*.7; flame.scale.y = .78+.27*Math.sin(t*7)+.16*Math.cos(t*18);
    ring.position.y = 2+.32*Math.sin(t*2);
    const sp = (t * 0.65) % 1;
    emberSparks.position.y = 1.65 + sp * 1.75;
    emberSparks.rotation.y = -t * 1.4;
    emberSparks.material.opacity = Math.sin(sp * pi) * 0.92;
  });
  for (let i=0;i<4;i++) {
    const a = i*pi/2+pi/4;
    stone.cyl(Math.sin(a)*3.3,.42,Math.cos(a)*3.3,.26,.3,1.86,copper,8,pi/2,a);
  }
  lights.push([0,3,0,fire],[13,1.8,1,fire],[0,2,-11,fire],[0,3,-26,fire]);
  W.smoke.push([0,3,0],[13,3,-2]); label(0,0,"三千年地火总炉",4.7);
  dial(stone,0,.018,-5.65,2.2,24,copper,.21,.35);
  label(0,-6.8,"地火眼",1.95);
  const stele = new VB().boxB(0,0,0,1.2,.21,.72,iron).boxB(0,.2,0,.76,1.35,.34,0x7d706c)
    .box(0,1.14,.18,.23,.23,.035,copper,0,0,pi/4).box(0,1.52,0,.85,.09,.46,soot);
  W.lppStele = stele.mesh(); W.lppStele.position.set(-6,0,1);
  W.lppStele.visible = false; group.add(W.lppStele);
  dial(stone,-6,.017,1,.81,12,iron,.22,.18);

  // 东街双风箱、连砧、铸剑门楣铁锤徽记与西侧大水轮。
  house(stone,glow,13,-1.4,7.5,4.5,{wall:0x88624d,dado:iron,windows:[-2.7,2.7],roofA:iron,roofB:soot});
  stone.box(13, 3.65, 0.92, 1.35, 0.36, 0.24, copper)
    .box(13, 4.02, 0.96, 0.16, 0.96, 0.14, C.woodL, 0, 0, 0.55)
    .box(13.24, 4.35, 0.98, 0.42, 0.24, 0.22, C.gold, 0, 0, 0.55)
    .box(13, 4.02, 0.96, 0.16, 0.96, 0.14, C.woodL, 0, 0, -0.55)
    .box(12.76, 4.35, 0.98, 0.42, 0.24, 0.22, iron, 0, 0, -0.55);
  label(13,-1.6,"小锤铸剑坊",4.6);
  for (const x of [10,16]) {
    stone.boxB(x,0,-3,1.05,5,1.05,iron).boxB(x,4.9,-3,1.28,.34,1.28,copper);
    W.smoke.push([x,5.4,-3]);
    for (let k=0;k<3;k++) {
      const u = x+.18*k, z = 2.4+k*1.65;
      stone.boxB(u,0,z,.52,.64,.68,C.woodD).box(u,.96,z,.35,.62,.44,iron)
        .box(u,1.26,z,.64,.15,.79,iron).box(u,1.36,z,.09,.045,.63,fire);
      circle(u,z,.42);
    }
  }
  for (const x of [8,18]) {
    stone.boxB(x,0,-3,1.36,.62,2.3,iron);
    for (let i=0;i<7;i++) stone.box(x,.73+.13*i,-3,i%2 ? 1 : 1.21,.15,1.97,i%2 ? C.wood : copper);
    obstacle(x,-3,1.3,2.3);
  }
  for (let i=0;i<2;i++) {
    waterwheel(W,-17+i*9,-8.5); obstacle(-17+i*9,-8.5,4,.84);
  }
  house(stone,glow,-14,-1,6,4.3,{wall:0x926450,windows:[-1.8,1.8],roofA:iron,roofB:soot});
  for (let i=0;i<6;i++) { crate(stone,-17+i*1.2,3); barrel(stone,-17+i*1.2,4.5); }

  // 桥上保留无遮挡的纵向行走线。熔河和流火在桥面下层滚动。
  for (const x of lanes) {
    bridge(stone,glow,x,-11,4.6,5,true);
    for (const s of [-1,1]) obstacle(x+2.24*s,-11,.2,5);
  }
  const lavaSheet = new THREE.Mesh(new THREE.PlaneGeometry(58,4.52),glowMat(0xff460e,.76));
  lavaSheet.rotation.x = -pi/2; lavaSheet.position.set(0,-.18,-11); lavaSheet.layers.set(LAYER_FX);
  group.add(lavaSheet);
  // 地下熔岩河动态翻涌火流带（不消耗随机源 R，沿河道横向滚涌）
  const flowV = new VB();
  for (let i = 0; i < 42; i++) {
    const fx = -24 + i * 1.18, fz = -11 + Math.sin(i * 1.7) * 1.35;
    flowV.box(fx, 0, fz, 0.85 + (i % 3) * 0.35, 0.045, 0.16 + (i % 2) * 0.08, i % 3 === 0 ? 0xffe47a : fire, 0, Math.cos(i) * 0.18);
  }
  const lavaFlow = new THREE.Mesh(flowV.geo(), glowMat(0xffae38, 0.85));
  lavaFlow.position.y = -0.11;
  lavaFlow.layers.set(LAYER_FX);
  group.add(lavaFlow);
  W.anim.push(t=>{
    lavaSheet.material.opacity = .64+.2*Math.sin(t*3.5);
    const p = (t * 0.28) % 1;
    lavaFlow.position.x = p * 4.8 - 2.4;
    lavaFlow.material.opacity = 0.55 + 0.32 * Math.sin(pi * p);
  });
  for (let j=0;j<120;j++) glow.box(R()*47-23,-.125,-13+R()*4,.24+R()*.8,.036,.08,j%2 ? fire : 0xffc750,0,R()*.27);
  label(0,-15,"赤焰裂谷",3.15);
  for (let side of [-1,1]) {
    for (let i=0;i<28;i++) {
      const x = side*(17.8+R()*3), z = -33+R()*18;
      stone.cyl(x,1.5,z,.65,1.25,2+R()*4,0x4a3033,6);
      glow.box(x-side*.8,1.67,z,.14,2.2,.16,fire); circle(x,z,1.14);
    }
    for (let i=0;i<9;i++) rock(stone,side*(6+i*1.65),9+R()*4,.7+R(),R);
    for (let i=0;i<6;i++) {
      const x=side*(9+R()*5), z=-32+R()*4;
      glow.cone(x,groundH(x,z)+.6,z,.38,1.8,fire,5); W.smoke.push([x,2,z]);
    }
  }
  for (let i=0;i<28;i++) {
    const x=i*1.3-18;
    stone.cyl(x,1,-33,.8,1.4,3+R()*4,iron,6); circle(x,-33,1.18);
  }
  label(0,-29,"焚心岩",2.92);
  W.herbs.push({x:-6,z:-20,kind:"copper"},{x:7,z:-25,kind:"iron"},{x:-7,z:-28,kind:"red"});
}

export const tiangongMap = cityMap({
  id:"tiangong", name:"地火 · 天工城", seed:4102, sky:0xcf9480, bounce:0xb05e4c,
  bounds:{x0:-21,x1:22,z0:-34,z1:16}, spawn:{x:0,z:11,face:Math.PI}, groundH,color,
  blocked:(x,z,fly)=>!fly && lava(x,z),
  zoneOf:(x,z)=>z<-23 ? "焚心岩" : z<-13.5 ? "赤焰裂谷" : z<-8.5 ? "熔河栈桥" :
    x>7 ? "小锤铸剑坊" : x<-7 ? "风箱坊" : z<-3 ? "地火眼" : "地火总炉",
  calm:["小锤铸剑坊","风箱坊","地火总炉","地火眼"]
},paint);
