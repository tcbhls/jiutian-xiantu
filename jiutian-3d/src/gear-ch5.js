// 第五章器道与阵道。沿用既有骨骼动作与战斗时钟；不向模型库、全局帧队列写入临时对象。
import { VB, THREE, glowMat, LAYER_FX } from "./gfx.js";
import { glyph, strip, within, repeat, dist, point, heal, live } from "./combat-shapes.js";
import { getCh5MeshGeo } from "./ch5-meshes.js";

const gold=0xffdf85, violet=0xc796ff, scarlet=0xf43b65;
const mkSvg = (b) => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">${b}</svg>`);
const HM_ICONS = {
  atk6: mkSvg(`<circle cx="64" cy="64" r="48" fill="none" stroke="#c796ff" stroke-width="6" stroke-dasharray="16 8"/><ellipse cx="64" cy="64" rx="52" ry="18" transform="rotate(-45 64 64)" fill="none" stroke="#ffe47a" stroke-width="4.5"/><line x1="16" y1="112" x2="112" y2="16" stroke="#1c1816" stroke-width="24" stroke-linecap="round"/><line x1="16" y1="112" x2="112" y2="16" stroke="#6228b8" stroke-width="16" stroke-linecap="round"/><line x1="16" y1="112" x2="36" y2="92" stroke="#ffe47a" stroke-width="22" stroke-linecap="round"/><line x1="92" y1="36" x2="112" y2="16" stroke="#ffe47a" stroke-width="22" stroke-linecap="round"/><circle cx="64" cy="64" r="10" fill="#fff8d6" stroke="#1c1816" stroke-width="3.5"/>`),
  q6:   mkSvg(`<path d="M14,114 L106,22" stroke="#b574ff" stroke-width="30" stroke-linecap="round" opacity=".45"/><polygon points="118,10 92,48 80,36" fill="#fff8d6" stroke="#1c1816" stroke-width="4.5"/><line x1="14" y1="114" x2="102" y2="26" stroke="#1c1816" stroke-width="22" stroke-linecap="round"/><line x1="14" y1="114" x2="102" y2="26" stroke="#6c2ec8" stroke-width="15" stroke-linecap="round"/><line x1="78" y1="50" x2="104" y2="24" stroke="#ffe47a" stroke-width="22" stroke-linecap="round"/><ellipse cx="58" cy="70" rx="22" ry="9" transform="rotate(45 58 70)" fill="none" stroke="#ffe47a" stroke-width="5"/>`),
  e6:   mkSvg(`<circle cx="64" cy="54" r="38" fill="#3a1868" stroke="#1c1816" stroke-width="6"/><circle cx="64" cy="54" r="29" fill="none" stroke="#c796ff" stroke-width="4" stroke-dasharray="10 6"/><rect x="52" y="10" width="24" height="92" rx="7" fill="#6c2ec8" stroke="#1c1816" stroke-width="6"/><rect x="46" y="10" width="36" height="16" rx="4" fill="#ffe47a" stroke="#1c1816" stroke-width="3.5"/><rect x="46" y="84" width="36" height="16" rx="4" fill="#ffe47a" stroke="#1c1816" stroke-width="3.5"/><ellipse cx="64" cy="108" rx="48" ry="11" fill="none" stroke="#ffe47a" stroke-width="6"/>`),
  meridian: mkSvg(`<circle cx="92" cy="36" r="22" fill="#183e42" stroke="#1c1816" stroke-width="5"/><polygon points="92,16 110,36 92,56 74,36" fill="none" stroke="#ffd970" stroke-width="4"/><line x1="16" y1="112" x2="94" y2="34" stroke="#1c1816" stroke-width="16" stroke-linecap="round"/><line x1="16" y1="112" x2="94" y2="34" stroke="#66f2dc" stroke-width="8" stroke-linecap="round"/><line x1="22" y1="106" x2="90" y2="38" stroke="#fff9d6" stroke-width="3.5" stroke-linecap="round"/><circle cx="92" cy="36" r="7" fill="#fff9d6"/>`)
};
export const HONGMENG = {
  stage:6,tier:5,mapName:"第五章 · 魔渊问债",
  n:"鸿蒙·定海神珍",short:"鸿蒙",atk:76,hp:240,mp:105,def:.18,crit:.22,spd:.1,proc:"ruyi_hongmeng",
  d:"【六阶终极神兵】九环扣定太古地脉。第三、五式金猿并击，破界贯盾，真身镇海。",
  styleName:"棍修·鸿蒙真身",styleDesc:"五式彻地通天，金猿随棍而至。破界一棍后震荡两次，法天象地以九环镇海。",
  look:{weapon:"ruyi",rodStage:6,earPin:1,blade:violet,sheath:null,pose:"relaxed",atkStyle:"rod6"},
  atkIc:HM_ICONS.atk6,
  atkFrames:[
    {motion:"ruyi_sweep",dur:.28,hit:.1,range:3.35,arc:2.3,mul:1.62,lunge:4.2,kb:3.6},
    {motion:"ruyi_flurry",dur:.32,hit:.1,range:3.65,arc:2.1,mul:.67,hits:3,lunge:4,kb:3.8},
    {motion:"ruyi_vault",dur:.33,hit:.16,range:3.8,arc:1.5,mul:2,lunge:6.2,kb:5.4},
    {motion:"ruyi_spin360",dur:.38,hit:.15,range:4.2,arc:Math.PI,mul:2.32,lunge:3,kb:6.2},
    {motion:"ruyi_pillar_smash",dur:.56,hit:.27,range:4.7,arc:2.35,mul:3.78,lunge:6,kb:10.5}
  ],
  q:{n:"鸿蒙·破界一棍",lb:"破界",mp:22,cd:3.6,ic:HM_ICONS.q6,
    d:"贯穿前方十二米，无视护盾并破甲六秒；原地余震两次。"},
  e:{n:"法天象地·九环镇海",lb:"镇海",mp:42,cd:11,ic:HM_ICONS.e6,
    d:"显化真身，以巨棒轰落九道神环，打断蓄力并震荡五米内的敌人。"},
  nextCost:null
};
export const RELICS5={
  b_qingyun_seal:{slot:"b",tier:5,ic:"qingyun_seal",n:"名宝 · 青云护山印",
    hp:210,mp:58,def:.14,proc:"qingyun",look:{relic:"qingyun_seal"},
    d:"七十二峰山灵共守一印。功法威力提高 15%，气血不足一半时再减伤 20%。"}
};
export const ARTS5={
  gf_misc_meridian:{n:"截阵破脉指",lb:"破脉",school:"any",genericTag:"通用指法",tier:4,
    mp:24,cd:7.2,ic:HM_ICONS.meridian,
    d:"【柳氏绝学】循阵眼点断十米内一线灵脉，穿盾、破甲并令敌人暴露弱点。重数越高，弱点持续越久。",
    src:"第五章《阵堂遗恨》生擒厉沧，交柳三娘亲手了结血债。"}
};
export function bloodLotus(weapon) {
  return weapon("w_xuelian","xuelian","saber","魔兵 · 绯烟血莲刃","绯烟红莲","#ff7189",
    {tier:5,atk:68,hp:120,crit:.18,spd:.1,ic:"xuelian_ic"},
    {weapon:"saber",saberKind:"war",blade:scarlet,sheath:0x3d1029},
    [
      ["bh_wave_cut",.25,.1,4.3,3.05,1.18,1.86],
      ["bh_willow_turn",.28,.12,4,3.3,1.37,2.1],
      ["bh_glide_spin",.36,.14,3,3.55,1.74,Math.PI],
      ["bh_tsunami_cleave",.45,.2,5.6,4.2,2.08,2.24]
    ],
    ["绯烟·分莲","分莲",21,3.8,"八米交剪双刃，穿盾并引爆莲瓣；每瓣回复 1% 气血，单次最多 9%"],
    ["血莲·涅槃","涅槃",39,10.8,"于敌足下绽放血莲，三次落瓣再引爆，最多回复 12% 气血"],
    "四式绯烟斩。前三式叠加五秒莲瓣（至多三瓣），末式耗瓣追击；器灵引爆可汲血。");
}

// 九环与血玉莲萼挂在本次装备实体下；主角换装时整树统一回收。
export function stepFinalGear(G,dt) {
  const hero=G.hero, w=G.S?.eq?.w;
  const rod=w==="w_ruyi" && G.S.ruyi===6, blade=w==="w_xuelian";
  if (!hero?.weapon || !(rod || blade)) return;
  if (!hero.finalGear) {
    const v=new VB();
    if (rod) for (let i=0;i<9;i++) {
      const r=i%2 ? .083 : .11;
      for (let j=0;j<10;j++) {
        const a=j*Math.PI/5+i*.13;
        v.box(r*Math.cos(a),r*Math.sin(a),-.39+i*.178,.017,r*.59,.03,j%2 ? gold : violet,0,0,a);
      }
    } else for (let i=0;i<6;i++) {
      const a=i*Math.PI/3;
      v.box(.11*Math.cos(a),.11*Math.sin(a),.21,.14,.068,.18,i%2 ? scarlet : gold,0,.58,a);
    }
    const m=glowMat(0xffffff,.85); m.vertexColors=true;
    const mesh=v.mesh(m,false);
    mesh.name=rod ? "hongmeng_rings" : "xuelian_guard";
    mesh.layers.set(LAYER_FX); hero.weapon.add(mesh); hero.finalGear=mesh;
  }
  hero.finalGear.rotation.z=(hero.finalGear.rotation.z+dt*(rod ? 1.6 : 2.4))%(2*Math.PI);
}

export function meridian(G,{dealHit,breakWind},{lv,mul}) {
  const {P,fx,sfx}=G,face=P.face,dx=Math.sin(face),dz=Math.cos(face);
  P.castT=.34; P.combat=4; sfx.cast();
  fx.spiralThrust(P.x,P.y,P.z,face,{palette:"gold",color:gold,length:10,rBase:.34,life:.36});
  // 《截阵破脉指》立体演出：青金贯脉指劲光矛 + 三道沿十米阵脉依次震碎的八角破阵环
  for (let s=0;s<3;s++) {
    const distM = 2.6 + s * 3.1;
    const rx = P.x + dx * distM, rz = P.z + dz * distM, ry = G.groundH(rx, rz) + 1.02;
    const rMat = glowMat(s % 2 ? gold : 0x6ef5dc, .88);
    const ring = new THREE.Mesh(new THREE.RingGeometry(.38 + s * .10, .56 + s * .12, 8), rMat);
    ring.position.set(rx, ry, rz); ring.rotation.y = face; ring.layers.set(LAYER_FX);
    fx.spawnMesh(ring, { life: .34, disposeGeo: true, update: (_, k) => {
      ring.rotation.z = k * 5.2 * (s % 2 ? -1 : 1);
      ring.scale.setScalar(.75 + k * .95);
      rMat.opacity = .88 * (1 - k);
    } });
  }
  for (const f of strip(G,P,face,10,.68)) {
    const y=G.groundH(f.x,f.z);
    fx.runeCircle(f.x,y,f.z,1.6,.5,{palette:"gold",rotSpeed:-3});
    fx.sparkle(f.x,y+1,f.z,gold,13);
    breakWind(f,"截阵",f.d.boss ? .26 : .75);
    f.brk=Math.max(f.brk||0,4+lv);
    f.weakT=Math.max(f.weakT||0,2+lv);
    dealHit(f,3.28*mul,dx,dz,2,true,0,{pierce:true});
  }
  return true;
}

// 莲瓣以敌人为宿主，随死亡、换装或战斗重置消散；范围技只在最后一拍结算一次回复。
export function createLotus(G,strike) {
  const {P,fx,sfx}=G;
  const marked=new Set();
  function forget(f) { marked.delete(f); f.lotus=f.lotusT=0; }
  function update(dt) {
    for (const f of marked) if (!live(f) || (f.lotusT-=dt)<=0) forget(f);
  }
  function mark(f) {
    if (!live(f)) return;
    f.lotus=Math.min(3,(f.lotus||0)+1); f.lotusT=5; marked.add(f);
    const y=G.groundH(f.x,f.z)+1.1;
    for (let i=0;i<f.lotus;i++) {
      const a=Math.PI*2*i/f.lotus;
      fx.add({x:f.x+.46*Math.sin(a),y,z:f.z+.46*Math.cos(a),vx:0,vy:.72,vz:0,
        size:.145,life:.65,color:scarlet,color2:gold,glow:1,shrink:true});
    }
  }
  function spend(f) {
    const n=f.lotus||0;
    if (!n) return 0;
    forget(f); fx.sparkle(f.x,G.groundH(f.x,f.z)+1,f.z,scarlet,4*n);
    return n;
  }
  function drain(petals,cap) {
    if (!petals || P.hp>=P.maxHp || P.dead) return;
    const hp=Math.min(P.maxHp-P.hp,Math.min(cap,petals)*.01*P.maxHp);
    heal(G,hp);
    G.ui.float("血莲 +"+Math.ceil(hp),{x:P.x,y:P.y+1.95,z:P.z},"heal");
  }
  function attack(i,a,targets) {
    const turn=i%2 ? -1 : 1;
    fx.slashArc(P.x,P.y,P.z,P.face,{palette:"blood",radius:a.range,arc:a.arc*2,dir:turn,tilt:turn*.36});
    if (i===3) fx.slashArc(P.x,P.y,P.z,P.face,{palette:"fire",radius:a.range*.89,arc:a.arc*2,dir:1,tilt:.38});
    for (const f of targets) {
      const n=i===3 ? spend(f) : 0;
      strike(f,a.mul+n*.46,i===3 ? 4 : .75);
      if (i!==3) mark(f);
    }
  }
  function cast(q,c,yaw) {
    if (q) {
      const origin=point(P);
      for (const dir of [-1,1]) fx.projectile({kind:"crescent",x:P.x,y:P.y+1,z:P.z,dx:Math.sin(yaw),dz:Math.cos(yaw),
        color:dir>0 ? scarlet : gold,tilt:dir*.74,scale:1.32,speed:20,life:.42});
      let petals=0;
      for (const f of strip(G,origin,yaw,8,1.3)) {
        const n=spend(f); petals+=n;
        strike(f,3.15+.54*n,4,true,0,origin,{pierce:true});
      }
      drain(petals,9);
      return;
    }
    const y=G.groundH(c.x,c.z);
    fx.runeCircle(c.x,y,c.z,4.35,1.25,{palette:"blood",rotSpeed:-2});
    repeat(G,4,.25,k=>{
      let petals=0;
      for (const dir of [-1,1]) fx.slashArc(c.x,y,c.z,yaw+k*1.04+dir*Math.PI/2,
        {palette:"blood",radius:4.35,arc:Math.PI,dir,tilt:.18+k*.12,life:.39});
      for (const f of within(G,c,4.35)) {
        const n=k===3 ? spend(f) : 0;
        petals+=n;
        strike(f,k===3 ? 3.2+.65*n : 1.18,k===3 ? 5 : .2,true,0,c,{element:"fire"});
        if (k!==3) mark(f);
      }
      if (k===3) { drain(petals,12); fx.pillar(c.x,y,c.z,scarlet,.58); sfx.boom(); }
    },.16);
  }
  return {attack,cast,update,reset:()=>{for(const f of marked) forget(f);}};
}

export function breakRealm(G,{dealHit,breakWind},giantRod) {
  const {P,fx}=G, origin=point(P), yaw=P.face;
  const dx=Math.sin(yaw), dz=Math.cos(yaw);
  P.castT=.38; P.combat=4;
  G.sfx.cast(); G.sfx.boom();
  giantRod(G,{x:P.x,y:P.y+1,z:P.z,face:yaw,len:12,radius:.31,stage:6,mode:"thrust",life:.52});
  repeat(G,3,.24,k=>{
    const b=point(origin,3.2+k*3.65,yaw);
    fx.baguaSkyStrike(b.x,G.groundH(b.x,b.z),b.z,1.36,{palette:"thunder",color:violet,life:.52});
    for (const f of strip(G,origin,yaw,12,1.45)) {
      if (!k) {
        f.brk=Math.max(6,f.brk||0);
        breakWind(f,"破界",f.d.boss ? .36 : .85);
      }
      dealHit(f,k ? .94 : 4.18,dx,dz,k===2 ? 6 : .48,true,0,{pierce:true});
    }
  });
}

// 法相取足下地气，巨棒抡向施法瞬间指定的阵心；加载 Blender 5.3 精雕的太古鸿蒙战猿真身法相（保持 hongmeng_avatar 名称契约）。
function avatar(G,src,face) {
  const mat=glowMat(0xffffff,.84); mat.vertexColors=true;
  const m=new THREE.Mesh(getCh5MeshGeo("hongmengAvatar",false),mat);
  m.name="hongmeng_avatar"; m.userData.sharedGeo=true; m.layers.set(LAYER_FX);
  m.rotation.y=face;
  const haloMat=glowMat(violet,.78);
  const halo=new THREE.Mesh(new THREE.TorusGeometry(1.18,.045,6,28),haloMat);
  halo.position.set(0,1.95,-.28); halo.layers.set(LAYER_FX);
  m.add(halo);
  m.position.set(src.x,G.groundH(src.x,src.z),src.z);
  G.fx.spawnMesh(m,{life:1.22,disposeGeo:true,update:(_,k)=>{
    const rise=Math.min(1,k*6);
    m.scale.setScalar(.82+rise*1.58);
    m.rotation.x=-.22+Math.min(1,k*3.5)*.38;
    halo.rotation.z=k*6.4;
    const fade=Math.min(1,(1-k)*2.5);
    mat.opacity=.84*fade; haloMat.opacity=.78*fade;
  }});
}

export function nineSeals(G,{dealHit,breakWind},giantRod) {
  const {P,fx}=G, target=G.EQ.nearestFoe(9);
  const c=target ? point(target) : point(P,4), y=G.groundH(c.x,c.z);
  const face=Math.atan2(c.x-P.x,c.z-P.z), src=point(c,-6.3,face);
  P.castT=.62; P.combat=4;
  G.sfx.cast(); avatar(G,src,face);
  fx.runeCircle(c.x,y,c.z,5.2,1.42,{palette:"thunder",rotSpeed:-1.45});
  giantRod(G,{x:src.x,y:G.groundH(src.x,src.z)+2.1,z:src.z,face,len:8.3,radius:.45,stage:6,mode:"slam",life:.8});
  repeat(G,5,.21,k=>{
    if (!k) {
      G.sfx.boom(); G.gfx.shake=Math.max(G.gfx.shake,.58);
      fx.bossLeapSlam(c.x,y,c.z,5.2,"gold"); fx.ring(c.x,y+.08,c.z,5.2,gold,.55);
    } else for (const offset of [0,Math.PI]) {
      const p=point(c,3.6,face+(k-1)*Math.PI/4+offset);
      fx.ring(p.x,y+.1,p.z,1.62,k%2 ? gold : violet,.4);
      fx.pillar(p.x,y,p.z,k%2 ? gold : violet,.39);
    }
    for (const f of within(G,c,5.2)) {
      const d=dist(f,c)||1;
      if (!k) { f.brk=Math.max(f.brk||0,6); breakWind(f,"镇海",f.d.boss ? .44 : 1.2); }
      dealHit(f,k ? 1.27 : 5.2,(f.x-c.x)/d,(f.z-c.z)/d,k===4 ? 8 : .3,true);
    }
  },.32);
}
