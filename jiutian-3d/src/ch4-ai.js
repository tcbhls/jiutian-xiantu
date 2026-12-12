// 百城敌人接入既有追击、蓄力、硬直和收招状态。预警坐标在蓄力时锁定，破招不会留下延迟伤害。
import { dist, moveTo, point } from "./combat-shapes.js";
import { groundH } from "./world.js";

export const CITY_WIND = {
  feather:.56, swoop:.63, hammer:.84, furnace:.94, pillars:1.1, fourSigns:1.05, starfall:1.28,
  fissure:.98, ambush:.77, crosscut:.49, goldLock:.81, phalanx:1.22, ghostSwing:.88,
  thunderSword:.77, soulClaw:.68, ramGate:1.12, quake:.94
};
const rushes = new Set(["swoop","crosscut","soulClaw","ramGate"]);
const magic = new Set(["feather","pillars","fourSigns","starfall","fissure","goldLock","phalanx","thunderSword"]);
const gate = { x:0,z:13 };
const y = o => groundH(o.x,o.z);

export function createCityAI(G,atk) {
  const { P,fx,sfx,foes } = G;
  function init(f) {
    if (f.kind === "yanmo_boss") f.shield=510;
    if (f.kind === "syq_boss") {
      f.formationWeak=!!G.S?.gf?.gf_misc_dragon_trap;
      f.shield=f.formationWeak ? 180 : 540;
    }
  }
  function rage(f) {
    if (!f.d.cityAI) return;
    f.sequence=0;
    if (f.kind==="hanchong_boss") {
      // 雷剑散尽才现魔爪，半招不跨阶段结算。
      f.state="chase"; f.cd=.35; f.marks=null;
      if (f.trail) f.trail.on=false;
      f.a.body.scale.multiplyScalar(1.12);
      fx.abyssEruption(f.x,y(f),f.z,2.95);
    } else if (f.kind==="yanmo_boss") {
      f.shield=Math.max(f.shield||0,240);
      fx.shieldDome(f.x,y(f),f.z,2.3,1,{palette:"fire"});
    }
  }

  function select(f,d) {
    const n=f.sequence || 0, far=d>3;
    switch(f.kind) {
      case "fire_crow": return n%2 ? "swoop" : "feather";
      case "lava_puppet": return "hammer";
      case "yuwen_guard": return far ? "crosscut" : "furnace";
      case "yanmo_boss": return !far && n%2 ? "furnace" : "pillars";
      case "syq_boss": return n%2 ? "starfall" : "fourSigns";
      case "lpp_boss": return !far && n%2 ? "furnace" : "fissure";
      case "sand_corpse": return far || !(n%2) ? "ambush" : "hit";
      case "black_thug": return "crosscut";
      case "tianji_cmd": return n%2 ? "crosscut" : "goldLock";
      case "kugu_gen":
        if (n%3===0 && !foes.some(o=>o.general===f && !o.dead)) return "phalanx";
        return d>3.7 ? "crosscut" : "ghostSwing";
      case "hanchong_boss": return f.phase===2 ? "soulClaw" : "thunderSword";
      case "beast_king": return far || !(n%2) ? "ramGate" : "quake";
    }
  }

  function wind(f,target) {
    f.sequence=(f.sequence||0)+1;
    const t=CITY_WIND[f.move]*(f.phase===2 ? .82 : 1);
    if (!t) return;
    f.aim=point(target); f.marks=[]; f.rushProgress=0;
    const c=f.aim;
    if (f.move==="ramGate" && f.sequence%2 && dist(f,gate)>2.5 && target===P) {
      c.x=gate.x; c.z=gate.z;
    }
    f.face=Math.atan2(c.x-f.x,c.z-f.z);
    const mark=(b,r,color=0xff754b)=>{
      f.marks.push({x:b.x,z:b.z,r});
      fx.telegraph(b.x,y(b),b.z,r,t,color);
    };
    if (f.shield>0) fx.shieldDome(f.x,y(f),f.z,1.8,t,{palette:f.formationWeak==null ? "fire" : "sword"});
    if (f.d.boss || f.d.elite) sfx.warn();
    if (rushes.has(f.move)) {
      const d=dist(f,c), r=f.move==="ramGate" ? 1.95 : 1.25, count=Math.max(1,Math.ceil(d/(1.6*r)));
      for (let i=1;i<=count;i++) mark(point(f,d*i/count),r,f.move==="soulClaw" ? 0xff3245 : 0xff904f);
      return;
    }
    switch(f.move) {
      case "hammer": mark(f,2.98); break;
      case "furnace": mark(f,3.72); break;
      case "quake": mark(f,4.56); break;
      case "ambush":
        fx.dust(f.x,y(f),f.z,18); f.hiddenT=t*.72; f.a.root.visible=false;
        mark(c,1.91,0xeecc83); break;
      case "goldLock": mark(c,2.37,0xffcc55); break;
      case "ghostSwing": mark(f,4.22,0x64ffb8); break;
      case "phalanx":
        for(let i=-1;i<=1;i++) mark(point(point(f,2.25),i*1.86,f.face+Math.PI/2),1.1,0x64ffb8);
        break;
      case "pillars":
        mark(c,1.85);
        for (let i=0,n=f.phase===2 ? 6 : 3;i<n;i++) mark(point(c,3.2,Math.PI*2*i/n),1.66);
        break;
      case "fissure":
        for (let i=1;i<=5;i++) {
          mark(point(f,i*1.71),1.48);
          if (f.phase===2 && i>2) for(const s of [-1,1]) mark(point(f,i*1.71,f.face+s*.52),1.32);
        }
        break;
      case "fourSigns":
        for (let i=0;i<4;i++) mark(point(c,1.47,i*Math.PI/2),1.88,0x74d7ff);
        fx.runeCircle(c.x,y(c),c.z,3.3,t,{palette:"sword"}); break;
      case "starfall":
        mark(c,3.38,0xd5a5ff);
        if (f.phase===2) for(const s of [-1,1]) mark(point(c,4.5,f.face+s*1.57),2.35,0xd5a5ff);
        break;
      case "thunderSword": mark(c,2.25,0xa8cfff); break;
      case "feather": fx.sparkle(f.x,y(f)+1.35,f.z,0xffb650,9); break;
    }
  }

  function update(f,dt) {
    if (f.hiddenT>0) {
      f.hiddenT=f.state==="wind" ? Math.max(0,f.hiddenT-dt) : 0;
      if (!f.hiddenT) f.a.root.visible=true;
    }
  }

  // 一次重叠阵纹只结算一击。受反震、身法无敌或护盾全挡时，魔爪不会凭空吸血。
  function hit(f,c,r,mul,melee=false) {
    if (P.dead || f.dead || f.removed || G.busy() || dist(c,P)>=r) return 0;
    const before=P.hp, element=f.move==="soulClaw" ? "demon" : f.d.element;
    G.hurtPlayer(atk(f)*mul,c.x,c.z,melee ? f : null,element);
    return P.dead || f.dead || f.removed ? 0 : Math.max(0,before-P.hp);
  }

  function cast(f,kind,color,n,power) {
    for (let i=0;i<n;i++) {
      const a=f.face+(i-(n-1)/2)*.26, dx=Math.sin(a),dz=Math.cos(a);
      fx.projectile({hostile:true,kind,x:f.x+dx*.38,y:y(f)+1.15,z:f.z+dz*.38,dx,dz,
        speed:12,life:1.08,h:1,color,hitTest(x,z) {
          if (f.dead || f.removed) return true;
          if (Math.hypot(P.x-x,P.z-z)>.57) return false;
          hit(f,{x,z},.6,power); return true;
        }});
    }
  }

  function strike(f) {
    if (!CITY_WIND[f.move]) return false;
    const m=f.move, b=f.aim, marks=f.marks;
    if (rushes.has(m)) { sfx.dash(); return true; }
    switch(m) {
      case "feather": sfx.fly(); cast(f,"fireball",0xff7833,3,.94); break;
      case "ambush":
        f.hiddenT=0; f.a.root.visible=true;
        if (!(f.rootT>0)) moveTo(f,b);
        fx.dust(f.x,y(f),f.z,20);
        fx.slashArc(f.x,y(f),f.z,f.face,{palette:"gold",radius:1.91,arc:5.8}); hit(f,f,1.91,1.16,true);
        break;
      case "hammer": case "furnace": case "quake":
        fx.bossLeapSlam(f.x,y(f),f.z,marks[0].r,"fire"); sfx.boom();
        hit(f,f,marks[0].r,m==="quake" ? 1.54 : 1.25,true); break;
      case "goldLock":
        fx.runeCircle(b.x,y(b),b.z,2.37,1.3,{palette:"gold"});
        if (hit(f,b,2.37,.86)) P.rootT=1.05;
        break;
      case "phalanx":
        for(const c of marks) {
          const o=G.spawnFoe(-1,["sand_corpse",c.x,c.z]);
          o.summoned=true; o.general=f; o.state="chase"; o.cd=1.35;
          fx.dust(c.x,y(c),c.z,13);
        }
        sfx.howl(); break;
      case "ghostSwing":
        fx.bossSpinSlash(f.x,y(f),f.z,4.22,"wood"); sfx.swing(0);
        hit(f,f,4.22,1.44,true); break;
      case "thunderSword":
        cast(f,"sword",0x8ecfff,3,.82);
        fx.thunderStrike(b.x,y(b),b.z,2.25); hit(f,b,2.25,1.13); break;
      case "fourSigns": case "starfall": case "pillars": case "fissure": {
        const fire=m==="pillars" || m==="fissure";
        if (m==="fissure") fx.moltenSlash(f.x,y(f),f.z,f.face,{length:8.5});
        for (const c of marks) {
          if (fire) fx.shieldDome(c.x,y(c),c.z,c.r,.43,{palette:"fire"});
          if (m==="fissure") fx.sparkle(c.x,y(c)+.5,c.z,0xff8c36,6);
          else fx.thunderStrike(c.x,y(c),c.z,c.r,{palette:fire ? "fire" : m==="fourSigns" ? "sword" : "thunder"});
          if (m==="fourSigns") fx.slashArc(c.x,y(c),c.z,f.face,{palette:"sword",radius:c.r,tilt:1.45});
        }
        sfx.boom();
        const nearest=marks.find(c=>dist(c,P)<c.r);
        if (nearest) hit(f,nearest,nearest.r,m==="starfall" ? 1.58 : 1.27);
        break;
      }
    }
    return true;
  }

  // 冲刺沿实际行走线分步检测，既不穿城墙，也不因掉帧越过主角。
  function rush(f,progress,control) {
    if (!rushes.has(f.move) || !f.aim) return;
    const k=Math.min(1,progress*1.3), prev=f.rushProgress;
    if (prev>=1) return;
    f.rushProgress=k;
    const c=point(f), m=f.move;
    moveTo(f,f.aim,control*(k-prev)/(1-prev));
    const dx=f.x-c.x,dz=f.z-c.z, l2=dx*dx+dz*dz||1;
    const t=Math.min(1,Math.max(0,((P.x-c.x)*dx+(P.z-c.z)*dz)/l2));
    c.x+=dx*t; c.z+=dz*t;
    const r=m==="ramGate" ? 1.95 : 1.25;
    if (m==="ramGate") fx.dust(f.x,y(f),f.z,2);
    if (k===1) {
      if (m==="ramGate") { fx.bossLeapSlam(f.x,y(f),f.z,r,"fire"); sfx.boom(); }
      else {
        for (const s of [-1,1]) fx.slashArc(f.x,y(f),f.z,f.face,
          {radius:1.7,tilt:s*.61,dir:s,palette:f.d.element==="fire" ? "fire" : "blood"});
      }
    }
    if (f.hitDone || dist(c,P)>=r) return;
    f.hitDone=true;
    const damage=hit(f,c,r,m==="ramGate" ? 1.62 : m==="soulClaw" ? 1.34 : 1.08,true);
    if (m==="soulClaw" && damage>0) {
      f.hp=Math.min(f.mhp,f.hp+damage*1.4);
      fx.sparkle(f.x,y(f)+1.4,f.z,0xf43166,14);
    }
  }
  return { init,rage,select,wind,update,strike,rush,magic };
}
