// 魔渊招式只保存起手时的落点。命中在收势前同步结算，不延迟到下一波或下一张地图。
import { dist, point } from "./combat-shapes.js";
import { groundH } from "./world.js";
import { finite } from "./runtime.js";
import { THREE, glowMat, LAYER_FX } from "./gfx.js";
import { getCh5MeshGeo } from "./ch5-meshes.js";

export const BLOOD_WIND={
  bloodEdge:.52,bloodRune:.88,cutStone:.96,tombRing:.86,
  sevenNails:1.08,bloodLotus:1.14,harvestBlood:1.33
};
export const BLOOD_SPELLS=["bloodRune","sevenNails","bloodLotus","harvestBlood"];
const red=0xff4e65;
const y=p=>groundH(p.x,p.z);

export function createMoyuanAI(G,atk) {
  const {P,fx,gfx,sfx}=G;
  function objective(f) {
    const o=f.sealTarget;
    if(!f.d.moyuanAI || !o || !Number.isFinite(o.x) || !Number.isFinite(o.z)) return null;
    return o;
  }
  function select(f,distance) {
    const i=f.sequence||0;
    if(f.kind==="blood_guard")return "bloodEdge";
    if(f.kind==="blood_mage")return "bloodRune";
    if(f.kind==="licang")return distance<3.9 && i%2 ? "tombRing" : "cutStone";
    if(f.phase===2)return ["harvestBlood","sevenNails","bloodLotus","cutStone"][i%4];
    return ["bloodLotus","sevenNails","cutStone"][i%3];
  }
  function rage(f) {
    f.sequence=0;
    f.state="chase"; f.cd=.42; f.t=0; f.marks=null;
    if(f.trail)f.trail.on=false;
    if(f.kind==="licang") {
      fx.abyssEruption(f.x,y(f),f.z,2.5);
    }
    if(f.kind==="blood_lord") {
      f.a.body.scale.multiplyScalar(1.13);
      if(f.a.dharmaWheel?.phase2) f.a.dharmaWheel.phase2.visible=true;
      fx.shieldDome(f.x,y(f),f.z,2.35,.56,{palette:"blood"});
      fx.abyssEruption(f.x,y(f),f.z,3.25);
    }
  }
  function wind(f,target) {
    f.aim=point(target); f.sealAim=objective(f); f.marks=[];
    const b=f.aim, d=dist(f,b), late=f.phase===2;
    f.face=Math.atan2(b.x-f.x,b.z-f.z);
    const life=BLOOD_WIND[f.move]*(late ? .82 : 1);
    f.sequence=(f.sequence || 0)+1;
    const mark=(p,r,c=red)=>{
      f.marks.push({x:p.x,z:p.z,r});
      fx.telegraph(p.x,y(p),p.z,r,life,c);
    };
    if(f.d.boss)sfx.warn();
    switch(f.move) {
      case "bloodEdge": mark(point(f,Math.min(1.15,d)),1.46,0xff9743);break;
      case "bloodRune": mark(b,1.71);break;
      case "tombRing": mark(f,3.97);break;
      case "cutStone": {
        const n=Math.min(7,Math.max(3,Math.ceil(d/1.76)));
        for(let i=1;i<=n;i++) {
          const p=point(f,i*Math.max(d,3)/n);
          mark(p,1.21,0xff7245);
          if(late && i>=2) mark(point(f,i*Math.max(d,3)/n,f.face+(f.sequence%2 ? .49:-.49)),1.16);
        }
        break;
      }
      case "bloodLotus":
        // 花瓣中心有直径四步的空隙，二阶段另加一道偏转花瓣。
        for(let i=0,n=late ? 7 : 6;i<n;i++)mark(point(b,3.72,f.face+i*2*Math.PI/n),1.69,0xe84fba);
        fx.runeCircle(b.x,y(b),b.z,1.22,life,{palette:"wood"});break;
      case "sevenNails":
        mark(b,2.04);
        for(let i=0;i<6;i++)mark(point(b,4.68,i*Math.PI/3+f.face),1.39,0xc276ff);
        break;
      case "harvestBlood":
        mark(b,3.32);fx.abyssTelegraph(b.x,y(b),b.z,3.32,life);break;
    }
  }
  function strike(f) {
    const marks=f.marks || [],m=f.move;
    if(!marks.length || G.busy() || f.dead || f.removed)return;
    const [b]=marks;
    const melee=m==="bloodEdge" || m==="tombRing";
    if(m==="bloodEdge") {
      fx.slashArc(f.x,y(f),f.z,f.face,{palette:"blood",radius:2.25,arc:2.15});
      sfx.swing(0);
    } else if(m==="bloodRune") {
      fx.abyssEruption(b.x,y(b),b.z,b.r); sfx.cast();
    } else if(m==="tombRing") {
      fx.bossSpinSlash(f.x,y(f),f.z,b.r,"blood"); sfx.swing(1);
    } else {
      if(m==="harvestBlood")fx.abyssEruption(b.x,y(b),b.z,b.r);
      if(m==="cutStone")fx.bossLeapSlam(f.x,y(f),f.z,1.8,"blood");
      for(const p of marks) {
        const py=y(p);
        fx.ring(p.x,py+.07,p.z,p.r,m==="sevenNails"?0xc47bff:red,.32,true);
        fx.sparkle(p.x,py+.42,p.z,m==="bloodLotus"?0xff8fd1:red,6);
        if(m==="bloodLotus" || m==="harvestBlood") {
          const bMat=glowMat(0xffffff,.88); bMat.vertexColors=true;
          const bm=new THREE.Mesh(getCh5MeshGeo("xuelianBloom",false),bMat);
          bm.userData.sharedGeo=true; bm.layers.set(LAYER_FX);
          bm.position.set(p.x,py+.04,p.z);
          const sc0=m==="harvestBlood"?1.42:.76;
          fx.spawnMesh(bm,{life:.48,disposeGeo:false,update:(_,k)=>{
            const s=sc0*(.45+Math.sin(Math.min(1,k*2.2)*Math.PI*.5)*.85);
            bm.scale.set(s,s*(.8+.35*k),s);
            bm.rotation.y=k*2.6;
            bMat.opacity=.88*(1-k);
          }});
        } else if(m==="sevenNails") {
          const nMat=glowMat(0xd468ff,.92);
          const nm=new THREE.Mesh(new THREE.ConeGeometry(.24,1.55,5),nMat);
          nm.rotation.x=Math.PI; nm.layers.set(LAYER_FX);
          nm.position.set(p.x,py+.76,p.z);
          fx.spawnMesh(nm,{life:.44,disposeGeo:true,update:(_,k)=>{
            nm.position.y=py+.78*(1-Math.min(1,k*3.2))+.42;
            nMat.opacity=.92*(1-k);
          }});
        }
      }
      gfx.shake=Math.max(gfx.shake,.27);sfx.boom();
    }
    const mul={bloodEdge:1,bloodRune:.96,tombRing:1.36,cutStone:1.32,
      sevenNails:1.29,bloodLotus:1.45,harvestBlood:1.51}[m] || 1;
    const amount=Math.max(0,finite(atk(f)*mul));
    // 多枚重叠血钉只结算一次。阵心替换或主角反震杀敌时，旧波次不向新阵写伤害。
    const contact=o=>marks.find(p=>dist(o,p)<p.r);
    const p=contact(P);
    if(p && !P.dead) {
      const before=P.hp;
      G.hurtPlayer(amount,p.x,p.z,melee?f:null,"demon");
      if(f.dead || f.removed || P.dead || G.busy())return;
      if(m==="harvestBlood" && before>P.hp) {
        f.hp=Math.min(f.mhp,f.hp+Math.min((before-P.hp)*1.25,f.mhp*.03));
        f.label.e.querySelector(".eb i").style.width=(100*f.hp/f.mhp)+"%";
        fx.sparkle(f.x,y(f)+1.7,f.z,0xff659b,18);
      }
    }
    if(f.sealAim && f.sealAim===objective(f) && contact(f.sealAim)) {
      const seal=f.sealAim; f.sealAim=null;
      if(typeof seal.onHit==="function")seal.onHit(amount,f);
    }
  }
  return {select,wind,strike,rage,objective};
}
