// 默认表现只创建身法自己的短命几何；可按身法编号替换 fx.movementVfx 下的绘制函数。
import { VB, glowMat } from "./gfx.js";
import { groundH } from "./world.js";

export function movementCue({fx,id,phase,stats,origin,target,face,color}) {
  const {x,z} = target, y = groundH(x,z)+.06;
  if (phase === "net") {
    const dx = x-origin.x, dz = z-origin.z, length = Math.hypot(dx,dz);
    const v = new VB();
    for (const h of [.12,.52,.92]) v.boxB(0,h,0,.065,.045,length,color);
    for (let t = -length/2; t <= length/2; t += .8) v.boxB(0,.1,t,.055,.86,.045,color);
    const mesh = v.mesh(glowMat(color,.6),false);
    mesh.rotation.y = Math.atan2(dx,dz);
    mesh.position.set((origin.x+x)/2,(groundH(origin.x,origin.z)+y)/2,(origin.z+z)/2);
    fx.spawnMesh(mesh,{life:2.5,disposeGeo:true,update:(_,k) => { mesh.material.opacity = .55+.2*Math.cos(61*k); }});
    return;
  }
  const burst = phase === "burst";
  fx.ring(x,y,z,burst ? (id === "ma_cloud" ? 2.6 : 3.5) : 1.15,color,burst ? .42 : .25,true);
  fx.sparkle(x,y+.65,z,color,burst ? 18 : 6);
  if (phase === "end" && id === "ma_thunder" && stats.lv >= 2) fx.thunderStrike(x,y,z,2.6);
  if (phase !== "start" || !stats.echo) return;
  const v = new VB();
  v.blob(0,1.48,0,.2,color,1.1,1).blob(0,.84,0,.32,color,1.54,1);
  for (const sign of [-1,1]) {
    v.blob(sign*.33,1,0,.106,color,2.6);
    v.blob(sign*.135,.33,0,.128,color,2.55);
  }
  const mesh = v.mesh(glowMat(color,.55),false);
  mesh.position.set(x,y,z); mesh.rotation.y = face;
  fx.spawnMesh(mesh,{life:stats.echo,disposeGeo:true,update:(_,k) => {
    mesh.position.y = y+.05*Math.sin(12*k);
    mesh.material.opacity = .52*(1-k*k);
  }});
}
