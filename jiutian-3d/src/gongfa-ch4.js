// 中州六诀。耗灵、冷却及器法合一交给功法主表，战斗状态只在当次战场有效。
import { THREE, VB, glowMat } from "./gfx.js";
import { getSwordBladeGeo } from "./vfx-meshes.js";
import { dist, point, within, live, repeat, heal, glyph, lift } from "./combat-shapes.js";

function art(n, lb, school, gate, mp, cd, d, src, color) {
  return { n, lb, school, ...gate, mp, cd, d, src: "元婴期 · " + src, realm: 13, ic: glyph(lb[0], color) };
}

export const CITY_ARTS = {
  gf_sword_star: art("九天星辰剑诀", "星剑", "sword", { reqWeapon: "sword" }, 28, 7.2,
    "七星剑芒连坠，阵心必中暴击，末星引爆群剑。", "天机城与沈砚秋论阵，或竞拍珍本。", "#cdb4ff"),
  gf_saber_flame: art("赤焰裂山刀", "裂山", "saber", { reqWeapon: "saber" }, 26, 6.6,
    "三道地火裂隙向前推进，对沙尸、木傀、冰属或破甲敌人增伤35%。", "赤焰裂谷斩炎魔，或替阿古寻回弯刀。", "#ff7744"),
  gf_gourd_heaven: art("太虚万剑朝宗", "太虚", "gourd", { reqWeapon: "gourd" }, 36, 10.2,
    "背开剑门，四秒内向前倾泻十六柄飞剑，每剑命中回灵。", "与望星酒楼的陆醉翁论剑丸。", "#8ce1ff"),
  gf_mage_starfall: art("周天星陨术", "星陨", "mage", { reqWeapon: "mage" }, 34, 9.4,
    "召紫金陨星砸落，击飞震晕群敌，落处燃起星火。", "了却沈砚秋与天工炉火之争。", "#a691ff"),
  gf_body_furnace: art("天地熔炉金身", "熔炉", "body", { reqArtOrWeapon: "body", genericTag: "通用体术" }, 24, 9.5,
    "化身熔炉六秒，减伤30%，每秒回复气血，灼烧近敌。", "天工城向炉婆婆请教，地火站桩洗髓。", "#ffd067"),
  gf_misc_dragon_trap: art("天机困龙阵", "困龙", "any", { genericTag: "通用困阵" }, 24, 10,
    "四柱锁敌四秒。首领改为迟缓60%并暴露破绽。", "沈砚秋阵道问答，或黄沙黑市购得阵图。", "#6fffd8")
};

const fire = { element: "fire" };
function dragonPillars(G, c, radius) {
  const y = G.groundH(c.x, c.z);
  const vb = new VB(), w = radius / Math.SQRT2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx*w, z = sz*w;
    vb.cyl(x,.98,z,.135,.20,1.96,0x6c9276,8).cyl(x,1.67,z,.24,.22,.14,0xf3cc83,8)
      .box(x,.16,z,.54,.32,.54,0xb78550).blob(x,2,z,.26,0x68ffca);
    for (let k=0; k<8; k++) {
      const a = k * .89;
      vb.blob(x+.17*Math.sin(a),.4+k*.16,z+.17*Math.cos(a),.09,0xe8b657);
    }
    // 四角各自向顺时针相邻阵柱牵出一条垂弧锁链。
    for (let k=0; k<24; k++) {
      const f=(k+.5)/24, alongX = sx === sz;
      vb.box(alongX ? x*(1-2*f) : x,1.25-1.2*f*(1-f),alongX ? z : z*(1-2*f),
        2*w/24,.09,.065,0x84ffe3,0,alongX ? 0 : Math.PI/2,k%2*.45);
    }
  }
  const mat = glowMat(0xffffff,.88); mat.vertexColors = true;
  const m = vb.mesh(mat,false);
  m.position.set(c.x,y,c.z);
  G.fx.spawnMesh(m, {life:4,disposeGeo:true,update:(_,k) => {
    m.scale.y = Math.min(1,k*18,(1-k)*15);
  }});
}

export function createCityArts(G, {dealHit, breakWind, nearestFoe}) {
  const {P,fx,sfx} = G;
  let furnace = 0, trap = null;
  const ground = c => G.groundH(c.x,c.z);
  function restrain() {
    for (const f of within(G,trap,trap.r)) {
      const duration = Math.min(.15, trap.t);
      if (f.d.boss) {
        f.trapT = Math.max(f.trapT || 0,duration);
        f.weakT = Math.max(f.weakT || 0,duration);
      } else f.rootT = Math.max(f.rootT || 0,duration);
    }
  }
  function execute(id, {lv,mul}, target) {
    const o = point(P), face = P.face, c = target ? point(target) : point(P,4);
    const y = ground(c);
    P.combat = 4; P.castT = .42;
    sfx.cast();
    if (id === "gf_sword_star") {
      fx.runeCircle(c.x,y,c.z,3.6,1.65,{palette:"thunder"});
      repeat(G,7,.19,i=>{
        const b = i === 6 ? c : point(c,1.48,face+Math.PI*i/3);
        const h = ground(b), scale = i === 6 ? 3.3 : 2.25;
        const blade = new THREE.Mesh(getSwordBladeGeo(),glowMat(i === 6 ? 0xffdb91 : 0xc3caff,.96));
        blade.position.set(b.x,h+5,b.z); blade.rotation.x = Math.PI/2; blade.scale.setScalar(scale);
        fx.spawnMesh(blade,{life:.3, sharedGeo:true, update:(_,k) => {
          blade.position.y = h + .68*scale + 4*(1-Math.min(1,k*3))**2;
          blade.material.opacity = Math.min(1,(1-k)*2);
        }});
        fx.pillar(b.x,h,b.z,0xd6c5ff,.32);
        if (i === 6) { sfx.boom(); fx.thunderStrike(c.x,y,c.z,3.7); }
        for (const f of within(G,b,i === 6 ? 3.75 : 1.88)) {
          const core = dist(f,c) <= 1.15 + f.d.r;
          dealHit(f,mul*(i === 6 ? 1.85 : .56),0,0,i === 6 ? 6 : 0,true,core ? 1 : 0);
        }
      },.15);
    } else if (id === "gf_saber_flame") {
      for (const angle of [face-.43,face,face+.43]) {
        const hit = new Set();
        repeat(G,5,.095,i=>{
          const b = point(o,.95+i*1.75,angle);
          fx.moltenSlash(b.x,ground(b),b.z,angle,{length:2,life:.58});
          for (const f of within(G,b,1.07)) if (!hit.has(f)) {
            hit.add(f);
            const bonus = f.kind === "sand_corpse" || f.d.model === "puppet" || f.d.element === "ice" || f.brk > 0;
            dealHit(f,1.48*mul*(bonus ? 1.35 : 1),Math.sin(angle),Math.cos(angle),3.5,true,0,fire);
          }
        });
      }
    } else if (id === "gf_gourd_heaven") {
      const gate = point(o,-1,face);
      fx.runeCircle(gate.x,P.y+1.2,gate.z,1.5,4,{palette:"sword"});
      repeat(G,16,.25,i=>{
        const offset = ((i*7)%16 - 7.5)/7.5, angle = face + offset*.65;
        const start = point(gate,offset*1.25,face+Math.PI/2);
        const t = nearestFoe(13,1.18);
        fx.projectile({kind:"gourd_sword",gilded:true,x:start.x,y:ground(start)+1.8,z:start.z,
          dx:Math.sin(angle),dz:Math.cos(angle),h:1,speed:18,life:.87,color:0xbfdaff,
          homing:()=>live(t)?t:nearestFoe(13,1.18),
          hitTest(x,z,p){
            for (const f of G.foes) if (live(f) && Math.hypot(f.x-x,f.z-z)<.57+f.d.r) {
              dealHit(f,.54*mul,p.dx,p.dz,.65,true); heal(G,0,1.5); return true;
            }
            return false;
          }});
      });
    } else if (id === "gf_mage_starfall") {
      const r = 4.3+lv*.22;
      fx.runeCircle(c.x,y,c.z,r,.85,{palette:"thunder"});
      const sphere = new THREE.Mesh(new THREE.IcosahedronGeometry(1.32,1),glowMat(0xffc865,.87));
      sphere.position.set(c.x,y+7,c.z);
      fx.spawnMesh(sphere,{life:.8,disposeGeo:true,update:(_,k)=>{
        sphere.position.y = y+7*(1-k*k); sphere.rotation.y = k*4.5;
      }});
      repeat(G,1,0,()=>{
        sfx.boom(); fx.bossLeapSlam(c.x,y,c.z,r,"fire"); fx.thunderStrike(c.x,y,c.z,r);
        fx.runeCircle(c.x,y,c.z,r,3,{palette:"fire"});
        for (const f of within(G,c,r)) {
          breakWind(f); lift(f,1.15); dealHit(f,mul*3.95,0,0,4,true,0,fire);
        }
        repeat(G,6,.5,()=>{
          fx.ring(c.x,y+.15,c.z,r,0xff9a36,.42,true);
          for (const f of within(G,c,r)) dealHit(f,.42*mul,0,0,0,true,0,fire);
        },.5);
      },.8);
    } else if (id === "gf_body_furnace") {
      furnace = 6;
      // 起手一轮炉火，此后每半秒扩散，整秒疗伤。
      repeat(G,13,.5,i=>{
        if (i && !(i%2)) heal(G,P.maxHp*(.018+.004*lv));
        fx.ring(P.x,P.y+.26,P.z,2.65,0xffa433,.42,true);
        for (const f of within(G,P,2.65)) dealHit(f,.34*mul,0,0,0,true,0,fire);
      });
    } else if (id === "gf_misc_dragon_trap") {
      const r = 3.4+lv*.2;
      trap = {...c,r,t:4}; restrain();
      fx.runeCircle(c.x,y,c.z,r,4,{palette:"wood"});
      dragonPillars(G,c,r);
      for (const f of within(G,c,r)) dealHit(f,1.2*mul,0,0,0,true);
    }
    return true;
  }
  return {
    execute, hurtMul:()=>furnace > 1e-7 ? .7 : 1,
    update(dt) {
      furnace = Math.max(0,furnace-dt);
      if (trap) { trap.t -= dt; if (trap.t <= 1e-7) trap = null; else restrain(); }
    },
    reset() { furnace = 0; trap = null; }
  };
}
