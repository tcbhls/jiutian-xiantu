// 随行者与主角共用世界碰撞规则。落点要检查整个人物的半径，而非只查中心的地形。
import { curMap, groundH, isBlocked, resolveMove } from "./world.js";

const radius=.32, offsets=[3,-3,4,2,-2,1,-1,0].map(k=>[Math.sin(k*Math.PI/4),Math.cos(k*Math.PI/4)]);
const distances=[1.1,1.6,.6,0];
export function followable(x,z,fly=false) {
  const m=curMap(), b=m.bounds;
  if (!Number.isFinite(x+z) || x<b.x0+1.2 || x>b.x1-2.6 || z<b.z0+1.2 || z>b.z1-2.6) return false;
  if (fly ? m.blocked(x,z,true) : isBlocked(x,z)) return false;
  // 推离后的坐标允许与边缘相切，避免浮点舍入造成重复脱困。
  const pad=radius-1e-6;
  for (const c of m.circles) if ((x-c.x)**2+(z-c.z)**2<(c.r+pad)**2) return false;
  for (const box of m.boxes) if (!box.off && x>box.x0-pad && x<box.x1+pad && z>box.z0-pad && z<box.z1+pad) return false;
  return Number.isFinite(groundH(x,z));
}

export function safeFollowPoint(P,fly=P.fly,side=1,out={}) {
  const face=Number.isFinite(P.face)?P.face:0;
  const a=Math.sin(face), b=Math.cos(face), y=groundH(P.x,P.z);
  // 两侧后方优先；在水面御剑时才允许退到可飞但不可步行的空域。
  for (let pass=0;pass<=(fly?1:0);pass++) {
    for (const r of distances) for (let i=0;i<(r?8:1);i++) {
      const [s,c]=offsets[i], x=P.x+r*(b*s*side+a*c), z=P.z+r*(b*c-a*s*side);
      if (!followable(x,z,pass) || Math.abs(groundH(x,z)-y)>=1.2) continue;
      out.x=x; out.z=z; return out;
    }
  }
  // 旧档可能连主角都在碰撞体内；围绕他补搜近邻，不能直接把伙伴塞进墙中。
  for(let r=2;r<=10;r+=.5) for(const [s,c] of offsets) {
    const x=P.x+r*s,z=P.z+r*c;
    if(followable(x,z,fly) && Math.abs(groundH(x,z)-y)<1.2) { out.x=x; out.z=z; return out; }
  }
  const home=curMap().spawn;
  const last=home && followable(home.x,home.z,fly) ? home : P;
  out.x=last.x; out.z=last.z; return out;
}

export function placeFollower(e,P) {
  safeFollowPoint(P,P.fly,e.side,e);
  e.face=P.face; e.speed=e.stuck=0; e.slide=0;
  e.atkI=-1; e.atkT=0; e.hit=false; e.bond=null;
  const h=groundH(e.x,e.z);
  e.a.root.position.set(e.x,P.fly?Math.max(h,-.38)+.7:h,e.z);
  e.a.root.rotation.y=e.face; e.sw.visible=!!P.fly;
}

function recover(e,P,fx) {
  placeFollower(e,P);
  fx.sparkle(e.x,e.a.root.position.y+.7,e.z,e.c.blade,6);
  return 0;
}

export function advanceFollower(e,P,target,dt,fx) {
  const {x,z}=e;
  if (!followable(x,z,P.fly) || Math.hypot(P.x-x,P.z-z)>10) return recover(e,P,fx);
  if (e.atkI>=0) return 0;
  const goal=e.goal;
  if(target) {
    const dx=x-target.x,dz=z-target.z,d=Math.hypot(dx,dz)||1;
    const reach=(target.d.r+1.1)/d;
    goal.x=target.x+dx*reach; goal.z=target.z+dz*reach;
  } else safeFollowPoint(P,P.fly,e.side,goal);
  const dx=goal.x-x, dz=goal.z-z, d=Math.hypot(dx,dz);
  if (d<.16) { e.stuck=e.slide=0; return 0; }
  const pace=P.fly?11:5.3, max=Math.max(pace*1.24,Math.hypot(P.vx,P.vz)*1.14);
  const step=Math.min(d,max*dt,d*dt*5), sx=dx/d*step, sz=dz/d*step;
  resolveMove(e,x+sx,z+sz,radius,P.fly);
  let moved=Math.hypot(e.x-x,e.z-z);
  // 绕行时若沿原方向只会回到贴墙点，保持上次的切线方向，直至绕开墙角。
  const direct=d-Math.hypot(goal.x-e.x,goal.z-e.z);
  if (d>.45 && (moved<.02*dt || (e.slide && direct<step*.25))) {
    // 沿墙优先向上次成功的一侧滑动，双向都受阻时不穿墙。
    let side=e.slide||e.side;
    for(let i=0;i<2;i++,side=-side) {
      e.x=x; e.z=z;
      resolveMove(e,x+side*sz,z-side*sx,radius,P.fly);
      moved=Math.hypot(e.x-x,e.z-z);
      if (moved>=.02*dt && followable(e.x,e.z,P.fly)) { e.slide=side; break; }
      e.x=x; e.z=z; moved=0;
    }
  }
  // 以第一次受阻的距离为基准。连续横跳时，单帧的微小回摆不能重置脱困计时。
  const left=Math.hypot(goal.x-e.x,goal.z-e.z);
  if (d>.45 && (e.stuck>0 || d-left<.02*dt)) {
    if (!e.stuck) e.stuckFrom=d;
    if (left<e.stuckFrom-.05) e.stuck=e.slide=0;
    else e.stuck+=dt;
  } else e.stuck=e.slide=0;
  if (e.stuck>=.6-1e-6 || !followable(e.x,e.z,P.fly)) return recover(e,P,fx);
  if (moved>1e-6) e.face=Math.atan2(e.x-x,e.z-z);
  return Math.min(1,moved/(dt*pace));
}
