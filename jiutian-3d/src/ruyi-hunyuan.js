// 金猿战影只保留一份共享几何。每次施放的透明材质、姿态和生命周期由特效池独立回收。
import { THREE, VB, glowMat } from "./gfx.js";
import { dist, point, repeat, strip, within } from "./combat-shapes.js";

const fire = { element: "fire" };
let apeGeo;
function apeShape() {
  if (apeGeo) return apeGeo;
  const vb = new VB(), amber = 0xff9432, gold = 0xffdc62, white = 0xfff3be;
  vb.blob(0,1.01,0,.43,amber,1.25,1).blob(0,1.05,.13,.32,gold,1.32,1)
    .blob(0,1.66,.09,.38,amber,1,1).blob(0,1.61,.24,.29,white,.93,1)
    .cyl(0,1.82,.08,.38,.39,.09,gold,10).cone(0,2,0,.21,.45,gold,8)
    .box(0,.78,0,.76,.15,.56,0xff5528);
  for (const sign of [-1,1]) {
    vb.blob(sign*.36,1.65,.09,.14,gold)
      .box(sign*.13,1.7,.49,.12,.055,.08,0xff620d,0,0,sign*.23)
      .box(sign*.24,.45,0,.26,.79,.33,amber,sign*.4,0,sign*.19)
      .box(sign*.32,.1,-sign*.13,.32,.2,.46,gold)
      .box(sign*.41,1.18,.28,.26,.28,.79,gold,-sign*.41,0,-sign*.24)
      .blob(sign*.46,1.18+sign*.18,.59,.18,white);
  }
  vb.cyl(0,1.19,.61,.062,.062,3.4,0xff7034,8,0,0,-1.19);
  for (const sign of [-1,1]) vb.cyl(sign*1.32,1.19+sign*.53,.61,.09,.09,.56,white,8,0,0,-1.19);
  for (let i=0;i<14;i++) vb.blob(.27*Math.sin(i*.3),.93-.33*Math.sin(i*.39),-.3-i*.072,.105,gold);
  return apeGeo = vb.geo();
}

function shadow(G, src, face, life, giant) {
  const mat = glowMat(0xffffff,.78); mat.vertexColors = true;
  const m = new THREE.Mesh(apeShape(),mat);
  m.name = "ruyi_hunyuan_ape";
  const h = G.groundH(src.x,src.z);
  m.position.set(src.x,h,src.z); m.rotation.y = face;
  m.scale.setScalar(giant ? 1.4 : 1);
  G.fx.spawnMesh(m,{life,sharedGeo:true,update:(_,k) => {
    const turn = Math.min(k*2.4,1);
    m.rotation.y = face + (giant ? .34 : 2) * (turn-.5);
    m.position.y = h + (giant ? .34 : .16)*Math.sin(Math.PI*turn);
    m.rotation.x = giant ? -.38 + turn*.56 : .13;
    mat.opacity = .82*Math.min(1,(1-k)*2);
  }});
}

export function apeStrike(G, face, last) {
  const src = point(G.P,1.45,face + (last ? -1 : 1)*Math.PI/2);
  shadow(G,src,face,.39,false);
  G.fx.slashArc(src.x,G.groundH(src.x,src.z),src.z,face,{palette:"gold",radius:3.4,arc:3.85,life:.32});
}

export function flameLane(G, len, dealHit) {
  const origin = point(G.P), face = G.P.face, y = G.P.y;
  repeat(G,6,.5,i => {
    if (i%2 === 0) G.fx.moltenSlash(origin.x,y,origin.z,face,{length:len,life:1});
    for (const f of strip(G,origin,face,len,1.25)) dealHit(f,.36,0,0,0,true,0,fire);
  },.18);
}

export function apeArray(G,{dealHit,breakWind},giantRod) {
  const {P,fx,sfx} = G;
  const target = G.EQ.nearestFoe(8), c = target ? point(target) : point(P,3);
  const y = G.groundH(c.x,c.z), face = P.face;
  P.castT = .58; P.combat = 4;
  sfx.cast(); fx.runeCircle(c.x,y+.06,c.z,4.8,1.2,{palette:"gold"});
  for (let i=0;i<3;i++) {
    const dir = face+i*2*Math.PI/3, b = point(c,-4.6,dir);
    shadow(G,b,dir,.7,true);
    giantRod(G,{x:b.x,y:G.groundH(b.x,b.z)+1.35,z:b.z,face:dir,len:5.8,radius:.3,stage:5,mode:"slam",life:.52});
  }
  repeat(G,5,.19,i => {
    if (!i) {
      sfx.boom(); G.gfx.shake = Math.max(G.gfx.shake,.55);
      fx.bossLeapSlam(c.x,y,c.z,4.8,"gold");
      G.ui.float("千钧棒阵",{x:c.x,y:y+2.1,z:c.z},"crit");
    }
    const b = point(c,i ? 1.55 : 0,face+i*Math.PI/2), radius = i ? 3.8 : 4.8;
    fx.abyssEruption(b.x,G.groundH(b.x,b.z),b.z,radius);
    for (const f of within(G,b,radius)) {
      const d = dist(c,f) || 1;
      if (!i) {
        f.brk = Math.max(6,f.brk || 0); breakWind(f,"千钧",1.25);
        f.stun = Math.max(f.stun,f.d.boss ? .6 : 1.25);
      }
      dealHit(f,i ? .93 : 4.65,(f.x-c.x)/d,(f.z-c.z)/d,i === 4 ? 8 : .6,true,0,fire);
    }
  },.208);
}
