// 东海敌人复用追击、前摇、硬直和死亡结算；只有招式决策与命中行为在此分派。
import { point, dist, moveTo } from "./combat-shapes.js";
import { groundH } from "./world.js";

export const SEA_WIND = { pincer: .48, shockball: .55, discharge: .5, bloodstep: .7, bind: .85, sickle: .56,
  surf: .83, vortex: 1.35, tentacle: .77, dive: .9, devour: 1.85 };
export function createSeaAI(G, atk) {
  const { P, fx, sfx } = G;
  function select(f, d) {
    const n = f.sequence || 0;
    switch (f.kind) {
      case "crab": return "pincer";
      case "eel": return d < 3 ? "discharge" : "shockball";
      case "scout_blood": return n % 2 ? "thrust" : "bloodstep";
      case "tianji_enf": return n % 2 ? "wave" : "bind";
      case "heisha_hunter": return n % 2 && d < 2.5 ? "spin" : "sickle";
      case "siren_gen": return n % 3 === 1 && !G.foes.some(o => o.summoned && !o.dead) ? "summon" : n % 3 === 2 ? "spin" : "surf";
      case "tide_avatar": return f.phase === 1 ? (n % 2 ? "tentacle" : "vortex") : (n % 2 ? "devour" : "dive");
    }
  }
  function wind(f,target=P) {
    if (!f.d.seaAI) return;
    f.sequence = (f.sequence || 0) + 1;
    const t = SEA_WIND[f.move] * (f.phase === 2 ? .82 : 1);
    if (!t) return;
    f.aim = point(target);
    const b = f.aim;
    if (f.move === "bloodstep" || f.move === "sickle") {
      fx.abyssEruption(f.x,groundH(f.x,f.z),f.z,1.35);
      if (f.move === "bloodstep") { f.hiddenT = t*.65; f.a.root.visible = false; }
    }
    if (f.move === "devour") {
      G.ui.toast("鲲影吞噬 · 趁蓄力破招！");
      fx.abyssTelegraph(f.x,groundH(f.x,f.z),f.z,5.5,t);
    } else if (f.move === "vortex" || f.move === "discharge" || f.move === "pincer") {
      const r = f.move === "vortex" ? 4.6 : f.move === "discharge" ? 3 : 2.2;
      fx.telegraph(f.x,groundH(f.x,f.z),f.z,r,t,0x78bbff);
    } else if (f.move !== "shockball") {
      fx.telegraph(b.x,groundH(b.x,b.z),b.z,f.move === "bind" ? 2.5 : 2.85,t,0xb86be6);
    }
    sfx.warn();
  }
  function update(f,dt,d) {
    if (f.hiddenT > 0 && (f.hiddenT -= dt) <= 0) f.a.root.visible = true;
    if (f.stun > 0) return;
    if (f.kind === "crab" && f.state === "chase" && d > 2 && !(f.rootT>0)) moveTo(f, point(f,dt*1.25,f.face + Math.PI/2));
    if (f.state !== "wind") return;
    if ((f.move === "vortex" || f.move === "devour") && dist(P,f) < 8 && !P.fly) moveTo(P, f, Math.min(.18,dt*1.22));
    if (f.move === "dive") f.a.root.position.y += dt*2.6;
  }
  function strike(f) {
    if (!SEA_WIND[f.move]) return false;
    const y = groundH(f.x,f.z), c = f.aim, power = atk(f);
    const pulse = (b,r,mul,melee = false) => {
      if (dist(P,b) >= r || P.dead || P.inv > 0) return false;
      const hp = P.hp;
      G.hurtPlayer(power*mul,b.x,b.z,melee ? f : null);
      return !P.dead && hp > P.hp;
    };
    switch (f.move) {
      case "pincer":
        fx.slashArc(f.x,y,f.z,f.face,{palette:"fire",radius:2.2}); pulse(f,2.2,1,true); break;
      case "shockball":
        fx.projectile({ kind:"starbolt", hostile:true, x:f.x, y:y+.65, z:f.z, dx:Math.sin(f.face), dz:Math.cos(f.face),
          speed:8.5,life:1.32,color:0x78cfff,hitTest(x,z) {
            if (Math.hypot(x-P.x,z-P.z) > .62) return false;
            if (pulse({x,z},.65,1)) P.shock = 2.4;
            return true;
          } });
        break;
      case "discharge":
        fx.thunderStrike(f.x,y,f.z,3);
        if (pulse(f,3,1.12)) P.shock = 2;
        moveTo(f,point(f,-2.5)); break;
      case "bloodstep": case "sickle":
        f.hiddenT = 0; f.a.root.visible = true;
        moveTo(f,point(c,-.84,P.face)); f.face = Math.atan2(P.x-f.x,P.z-f.z);
        fx.slashArc(f.x,groundH(f.x,f.z),f.z,f.face,{palette:"blood",radius:2.4,arc:5.5});
        if (f.move === "bloodstep") fx.slashArc(f.x,groundH(f.x,f.z),f.z,f.face+.9,{palette:"abyss",radius:2.25});
        pulse(f,2.4,1.22,true); break;
      case "bind":
        fx.runeCircle(c.x,groundH(c.x,c.z),c.z,2.5,1.65,{palette:"gold"});
        if (pulse(c,2.5,.74)) P.rootT = 1.42; break;
      case "surf": case "dive": {
        const origin = point(f);
        moveTo(f,c);
        const dx = f.x-origin.x, dz = f.z-origin.z, d2 = dx*dx+dz*dz || 1;
        const a = Math.max(0,Math.min(1,((P.x-origin.x)*dx + (P.z-origin.z)*dz)/d2));
        const b = { x:origin.x+dx*a, z:origin.z+dz*a };
        fx.petKunTide(f.x,groundH(f.x,f.z),f.z,3);
        if (dist(P,f)<2.9) pulse(f,2.9,1.55,true); else pulse(b,1.32,1.25,true);
        break;
      }
      case "vortex":
        fx.abyssEruption(f.x,y,f.z,4.6); pulse(f,4.6,1.14); break;
      case "tentacle":
        for (let i=-1;i<=1;i++) fx.abyssEruption(c.x+i*1.35,groundH(c.x,c.z),c.z,1.58);
        pulse(c,2.85,1.45); break;
      case "devour": {
        const before = P.hp;
        if (pulse(f,5.5,1.6) && before > P.hp) {
          f.hp = Math.min(f.mhp,f.hp+(before-P.hp)*1.35);
          fx.sparkle(f.x,y+1.4,f.z,0xe3446c,18);
        }
        break;
      }
    }
    return true;
  }
  return { select, wind, update, strike };
}
