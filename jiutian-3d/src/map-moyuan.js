// 血煞魔渊：南入北出主脊，西行寻柳氏遗址，东行破三座副阵。三排石梁横贯双涧。
import { THREE, VB, glowMat, LAYER_FX } from "./gfx.js";
import { cityMap, halo, dial } from "./city-kit.js";
import { sstep, hash, rock } from "./kit.js";

export const MOYUAN = {
  bones:[-14,6], echo:[-15,1], duel:[-14,-6],
  seals:[[12,11],[16,0],[10,-12]], altar:[0,-19], core:[0,-23],
  saint:[4,17], gate:[0,23]
};
const RIM=0x452939, GLASS=0x593e57, ASH=0x756577;
const fissure=(s,z)=>s*(6.2+1.1*Math.sin(z*.28));
const crack=(x,z)=>z>-17 && z<14 && Math.abs(x-fissure(Math.sign(x) || 1,z))<1.44;
const crossing=z=>Math.min(Math.abs(z+11),Math.abs(z),Math.abs(z-11))<=1.64;
function groundH(x,z) {
  const rise=sstep(-16,-20,z)*1.08;
  return crack(x,z) && !crossing(z) ? -.82 : rise;
}
function color(x,z) {
  const n=hash(x,z);
  if(crack(x,z))return crossing(z)?0x736170:0x431429;
  if(z < -16 || Math.abs(x)<2.1)return n<.55 ? 0x483545 : 0x644252;
  if(x < -8)return n<.35 ? GLASS : n<.73 ? 0x393443 : ASH;
  return n<.6 ? RIM : 0x643737;
}
const blocked=(x,z,fly)=>!fly && crack(x,z) && !crossing(z);
function zoneOf(x,z) {
  if(z<-21)return "血祭母阵眼";
  if(z<-16)return "血雾祭坛";
  if(z>14)return "断魂关";
  if(x<-8)return z<-3?"屠阵台":"柳氏旧阵堂";
  if(x>8)return "三煞镇脉台";
  return "血煞魔渊裂谷";
}

// 光阵各自成组，剧情熄阵只切换显隐；进退地图无需重复注册动画。
function sigil(W,x,z,r,col,teeth=16) {
  const y=groundH(x,z), g=new THREE.Group(), gold=new VB();
  g.position.set(x,y+.11,z);W.group.add(g);
  const ring=halo(g,0,0,0,r,col,.08,.9);
  halo(g,0,.02,0,r*.53,col,.05,.63);
  dial(gold,0,.03,0,r*.87,teeth,col,r*.056,r*.16);
  for(let i=0;i<3;i++) gold.box(0,.02,0,r*1.43,.024,.047,col,0,Math.PI*i/3);
  const strokes=gold.mesh(new THREE.MeshBasicMaterial({vertexColors:true}),false);
  strokes.layers.set(LAYER_FX);g.add(strokes);
  const shard=new THREE.Mesh(new THREE.OctahedronGeometry(.22),glowMat(col,.88));
  shard.scale.y=1.65;shard.layers.set(LAYER_FX);g.add(shard);
  W.anim.push(t=>{
    if(!g.visible)return;
    strokes.rotation.y=t*.31;ring.material.opacity=.62+.25*Math.sin(t*3);
    shard.position.y=.85+.12*Math.sin(t*1.9+x);shard.rotation.y=-t*1.2;
  });
  return g;
}

function ravines(W,stone,glow) {
  const rim=new VB(), bed=new VB();
  for(const s of [-1,1]) {
    for(let z=-16.75;z<14;z+=.5) {
      if(crossing(z)) continue;
      const x=fissure(s,z);
      bed.box(x,-.16,z,2.83,.08,.58,0xa42847);
      for(const k of [-1,1]) {
        rim.box(x+1.47*k,.03,z,.32,.18,.53,0x2d2236);
        glow.box(x+1.33*k,.088,z,.05,.06,.53,0xff536a);
      }
      if(Math.round(z*4)%7===0) W.smoke.push([x,.04,z]);
    }
    for(const z of [-11,0,11]) {
      const x=fissure(s,z);
      for(let i=-5;i<=5;i++) stone.box(x+.43*i,.014,z,.401,.09,3.13,i%2 ? 0x766071 : 0x665061);
      for(const k of [-1,1]) {
        stone.box(x,.16,z+1.51*k,4.85,.23,.19,0x352a3d);
        for(const side of [-1,1]) {
          stone.boxB(x+side*2.22,0,z+1.51*k,.4,.59,.4,0x50394e);
          glow.box(x+side*2.22,.61,z+1.51*k,.28,.09,.28,0xffaa74);
        }
      }
    }
  }
  const flow=bed.mesh(new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.93}),false);
  flow.layers.set(LAYER_FX);W.group.add(flow,rim.mesh());W.anim.push(t=>{flow.position.y=.05*Math.sin(t*1.72);});
}

function ruins({W,stone,glow,circle,obstacle,label,R}) {
  // 断梁与翻扣的阵匣只压在西墙边；堂前留出拾骨、追影、斗法的连续石坪。
  label(-15,7.8,"柳氏旧阵堂 · 琉璃焦土",2.8);
  label(-14,-8.3,"屠阵台",2.7);
  const baseY=.04;
  for(let i=0;i<95;i++) {
    const x=-20+R()*10,z=-3+R()*12,a=R()*Math.PI;
    stone.box(x,baseY+R()*.023,z,.35+R()*.85,.04,.21+R()*.39,i%2?GLASS:0x383944,0,a);
    if(i%5===0) glow.box(x+.21,.098,z,.3,.024,.046,0x71c2c7,0,a);
  }
  for(const [x,z,h] of [[-19,7,1.24],[-19,2,3.3],[-19,-2.2,2.2],[-10,7,3.4],[-10,2.8,1.4]]) {
    stone.boxB(x,0,z,.74,.34,.74,ASH).cyl(x,h*.5+.3,z,.23,.3,h,0x2e2331,7)
      .box(x,h+.18,z,.74,.26,.77,0x2d2330,0,0,.3);
    glow.box(x,h+.34,z,.45,.06,.21,0xf07746,0,0,.3);
    circle(x,z,.42);W.smoke.push([x,h+.46,z]);
  }
  stone.box(-19.1,1.45,4.2,.34,.42,6,0x27202f,.59).box(-18.5,.37,6.5,1,.7,1.5,0x392530);
  obstacle(-19,4.3,.9,4.35);
  stone.cyl(-14,.095,6,.8,.83,.13,0x25253b,8);
  for(let i=0;i<4;i++) stone.box(-14,.18,5.78+.12*i,.72-.07*i,.09,.073,0xf1dbb2,0,.1+i*.075);
  stone.blob(-14.46,.23,6.02,.18,0xd9c59d,.8);
  glow.box(-13.78,.26,6,.32,.08,.23,0xb0dedd,0,.47);
  W.echo=sigil(W,...MOYUAN.echo,1.26,0x86e3e5,12);
  W.motes.push([-14,.4,6],[-15,.4,1]);
  dial(stone,-14,.06,-6,3.65,24,0x95726b,.25,.62);
}
function paint(env) {
  const {W,R,stone,glow,label,lights,circle}=env;
  ravines(W,stone,glow);ruins(env);
  W.portals=[{x:0,z:23,r:1.75,text:"归阵 · 青云镇",to:"town",at:{x:0,z:8,face:Math.PI}}];
  W.altar={x:-4,z:19,r:1.45};
  sigil(W,0,23,1.6,0xffcf79);sigil(W,-4,19,1.28,0x8ef3e3,12);
  label(0,23,"断魂关 · 归阵");label(-4,19,"静心台",2.3);
  for(const s of [-1,1]) {
    const x=s*2.83;
    stone.boxB(x,0,21.8,.72,4.65,.7,0x2e2334).box(x,3.82,21.8,1.1,.48,.86,0x43263a)
      .cone(x,5.3,21.8,.48,1.47,0x241d31,4);
    glow.box(x,3.86,22.25,.27,.27,.08,0xf59970,0,0,Math.PI/4);
    circle(x,21.8,.41);
    lights.push([x,3.72,22.42,0xff734e]);
  }
  stone.box(0,4.37,21.8,6.6,.39,.65,0x4a263e);
  for(let i=0;i<6;i++) {
    const z=-16.9-i*.58;
    stone.box(0,groundH(0,z),z,7.42,.135,.57,i%2 ? 0x66505a:0x593d48);
  }
  label(0,-18.5,"血雾祭坛"); label(0,-23.7,"血祭母阵眼",3.5);
  W.core=sigil(W,...MOYUAN.core,3.3,0xff3671,36);
  const fog=glowMat(0xcf2259,.09);
  for(let i=0;i<12;i++) {
    const angle=i*TAU/12, x=5.53*Math.sin(angle),z=-23+5.4*Math.cos(angle);
    const mist=new THREE.Mesh(new THREE.SphereGeometry(1,8,5),fog);
    mist.scale.set(3.2,.81,1.43);mist.layers.set(LAYER_FX);W.core.add(mist);
    W.anim.push(t=>mist.position.set(4.65*Math.sin(angle+t*.1),.45+.23*Math.sin(t+angle),4.32*Math.cos(angle+t*.1)));
    if(z>-18.7) continue;
    const y=groundH(x,z);
    stone.cyl(x,y+1.32,z,.33,.56,2.64,0x2b2032,5).cone(x,y+3.16,z,.44,1.4,0x5d3049,5);
    glow.cyl(x,y+2.51,z,.41,.41,.15,0xff4164,5);circle(x,z,.49);
    if(i===3 || i===9)lights.push([x,y+2.87,z,0xff346b]);
  }
  W.seals=MOYUAN.seals.map(([x,z],i)=>{
    label(x,z,["副阵 · 引魂","副阵 · 聚煞","副阵 · 燃血"][i],2.15);
    stone.cyl(x,.02,z,1.81,1.95,.08,0x342439,12);
    const g=sigil(W,x,z,1.64,0xff4b5a,18);
    for(let k=0;k<3;k++){
      const a=k*TAU/3,u=x+2.42*Math.sin(a),v=z+2.42*Math.cos(a);
      stone.cone(u,.62,v,.38,1.25,0x271e30,5);
      glow.blob(u,1.33,v,.12,0xff805e,.83);
    }
    return g;
  });
  for(let i=0;i<110;i++) {
    const side=i%2?1:-1, along=i%4<2;
    const x=along ? side*(21.2+R()*3.6) : R()*46-23, z=along ? R()*55-29 : side>0 ? 26+R()*2.5:-30+R()*1.4;
    rock(stone,x,z,.55+R()*1.6,R);
    if(i%3===0)stone.cone(x,1.63,z,1+R(),4+R()*4,0x352638,5,R()*TAU);
  }
}
const TAU=2*Math.PI;
export const moyuanMap=cityMap({
  id:"moyuan",name:"西域 · 血煞魔渊",bounds:{x0:-24,x1:24,z0:-30,z1:28},
  sky:0x70354d,bounce:0xa65c75,seed:55693,spawn:{x:0,z:20,face:Math.PI},
  calm:["断魂关"],groundH,color,zoneOf,blocked
},paint);
