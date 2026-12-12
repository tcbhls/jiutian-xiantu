// 只为火鸦和裂山妖王补可动部件；沿用角色材质、受击闪白与既有剪影绑定。
import { THREE, VB, makeActorMat } from "./gfx.js";
import { makeWolf } from "./actors.js";

function attach(vb, parent, mat) {
  const part = vb.mesh(mat);
  part.userData.sil = true; parent.add(part); return part;
}

export function makeFireCrow() {
  const root = new THREE.Group(), body = new THREE.Group(), mat = makeActorMat();
  body.position.y = 1.22; root.add(body);
  const v = new VB().blob(0,0,0,.31,0x471929,.8).blob(0,.13,.24,.23,0x2d1926)
    .box(0,.08,.51,.16,.13,.26,0xffb63f,.19)
    .box(0,-.07,-.48,.28,.09,.67,0xc54226,-.13);
  const wings = [];
  for (const s of [-1,1]) {
    v.blob(s*.12,.19,.403,.047,0xffee73).box(.16*s,0,-.46,.16,.075,.7,0xf07225,0,-.25*s)
      .box(s*.08,.34,.17,.08,.28,.1,0xfe5917,-.41);
    const wing = new VB().box(.46*s,0,0,.82,.11,.34,0x562233);
    for (let i=0;i<7;i++) {
      wing.box((.31+.12*i)*s,-.025,-.19,.16,.074,.63+i*.04,i%2 ? 0xa32619 : 0xff6f27,0,-s*.38)
        .box((.42+.13*i)*s,-.02,-.48-i*.02,.14,.085,.17,0xffc147,0,-s*.38);
    }
    wings.push(attach(wing,body,mat));
  }
  attach(v,body,mat);
  return { root,body,mat,wings,clock:0,scale:1.08,flash:0 };
}

export function animateFireCrow(a,dt,st) {
  a.clock += dt;
  const dead=Math.min(1,st.dead || 0), launch=Math.sin(Math.PI*Math.min(1,st.attack?.t || 0));
  const flap=Math.sin(a.clock*(st.speed ? 15 : 9))*.49+.17+(st.wind || 0)*.6-launch*.62;
  a.wings[0].rotation.z=-flap; a.wings[1].rotation.z=flap;
  a.body.position.y=(1.23+.085*Math.sin(a.clock*4)+.5*(st.wind||0)-.7*launch)*(1-dead)+.12;
  a.body.rotation.set(.58*launch-.19*(st.hurt||0),0,1.5*dead);
  a.flash=Math.max(0,a.flash-dt*6); a.mat.emissive.setScalar(.86*a.flash);
}

export function makeBeastKing() {
  const a=makeWolf("alpha"), plates=new VB(), mask=new VB();
  a.body.scale.setScalar(a.scale=2.65);
  for (const s of [-1,1]) {
    plates.box(.22*s,.11,.21,.18,.24,.28,0x822331,0,0,-s*.34)
      .box(.23*s,.19,.21,.19,.08,.34,0xd18937,0,0,-s*.34);
    mask.box(.12*s,.1,.1,.08,.12,.23,0xb95425)
      .box(.16*s,.24,-.01,.073,.37,.1,0xffd795,-.48,0,-.44*s)
      .box(.091*s,.076,.207,.105,.03,.043,0xff5918,0,0,s*.32);
  }
  for (let i=0;i<5;i++) {
    const z=.29-i*.138;
    plates.box(0,.25,z,.39,.09,.117,i%2 ? 0x703032 : 0xd2842d)
      .box(0,.32,z,.072,.22,.067,0xff6518,-.5);
  }
  attach(plates,a.torso,a.mat); attach(mask,a.head,a.mat);
  return a;
}
