// 海妖骨架占位，三类海兽均沿用敌人状态机和轮廓材质接口。
import { THREE, VB, makeActorMat } from "./gfx.js";

export function makeMarine(kind) {
  const root = new THREE.Group(), mat = makeActorMat(), body = new THREE.Group(), fins = [];
  const crab = kind === "crab", kun = kind === "tide_avatar";
  const top = crab ? 0x316775 : kun ? 0x251542 : 0x184b66, trim = crab ? 0xff995e : kun ? 0x8f4be6 : 0x62e6ff;
  function part(v, x = 0, y = 0, z = 0) {
    const m = v.mesh(mat); m.userData.sil = true; m.position.set(x,y,z); body.add(m); return m;
  }
  root.add(body);
  const v = new VB();
  if (crab) {
    v.blob(0,0,0,.63,top,.61,1).cyl(0,.24,0,.28,.5,.19,0x648993,8);
    for (const side of [-1,1]) {
      v.blob(.23*side,.24,.4,.088,trim);
      const leg = new VB();
      for (let i=0;i<3;i++) leg.box(side*.29,-.19,.24*i-.37,.72,.1,.106,top,side*(i-1)*.4,0,-side*.48);
      leg.box(.23*side,0,.54,.22,.2,.48,0xb55436).box(.17*side,.08,.83,.21,.24,.34,trim).box(.36*side,.06,.78,.14,.18,.4,trim);
      fins.push(part(leg,.4*side));
    }
  } else {
    for (let i=0;i<6;i++) {
      const b = new VB().blob(0,0,0,(kun ? .76 : .34) * (1-i*.115),i%2 ? top : trim,.82,1);
      fins.push(part(b,0,0,.48-i*(kun ? .52 : .34)));
    }
    for (const side of [-1,1]) {
      v.blob((kun ? .38 : .17)*side,.14,kun ? 1.02 : .72,kun ? .102 : .066,0xffdf79);
      if (kun) v.box(side*1.04,0,-.3,1.55,.15,.52,0x392f70,0,side*.5,side*.24)
        .box(side*.41,.1,-2.21,.94,.12,.42,trim,0,side*.59,side*.3);
    }
  }
  part(v);
  const nail = kun && part(new VB().cyl(0,.85,0,.09,.05,1,0xc72e45,6).box(0,1.34,0,.43,.15,.43,0xff4c64));
  if (nail) nail.visible = false;
  return { root, mat, body, fins, nail, crab, scale: 1, time: 0, flash: 0 };
}
export function animateMarine(a,dt,st) {
  a.time += dt;
  const strike = st.attack ? Math.sin(st.attack.t*Math.PI) : 0;
  const fallen = Math.min(1,st.dead || 0);
  a.body.position.y = (a.crab ? .44 : a.nail ? 1.3 : .68) + Math.sin(a.time*4)*.07 - fallen*.4 + strike*.22;
  a.body.rotation.z = fallen*Math.PI + Math.sin(a.time*3)*.06;
  a.body.rotation.x = (st.wind || 0)*-.28 + strike*.32;
  for (let i=0;i<a.fins.length;i++) {
    if (a.crab) a.fins[i].rotation.x = -strike*.9 + Math.cos(a.time*8+i)*.12;
    else a.fins[i].position.x = i*.065*Math.sin(a.time*6-i*.65);
  }
  a.flash = Math.max(0,a.flash-dt*6); a.mat.emissive.setScalar(a.flash*.64);
}
