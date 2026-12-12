// 金丹八法。耗灵、重数和器法合一倍率由功法总表统一结算。
import { point, within, strip, repeat, heal, moveTo, live, glyph, dist } from "./combat-shapes.js";
import { fxBodySlamImpact, fxSlaySwordLotusBloom } from "./gongfa-vfx.js";

function art(n, lb, school, req, mp, cd, d, src, color) {
  return { n, lb, school, ...req, mp, cd, tier: 3, d, src, ic: glyph(lb[0], color, 2) };
}
export const SEA_ARTS = {
  gf_sword_tide: art("碧海潮生剑","潮剑","sword",{ reqWeapon: "sword" },20,5.2,"三浪递进，第三浪增伤45%并击退。","蓬莱听潮崖与云裳切磋或并肩守礁","#5ae3ff"),
  gf_sword_thunder: art("紫霄剑雷","剑雷","sword",{ reqWeapon: "sword" },34,9.8,"贯空雷剑破甲，焦土剑痕持续放电。","金丹兼修青云御剑术和五雷正法，听潮崖论剑获胜","#ae91ff"),
  gf_saber_tide: art("斩浪断海刀","断海","saber",{ reqWeapon: "saber" },24,6.4,"霸体蓄势，刀罡无视防御，重创护盾和精英。","守诺护送无涯古剑匣，协助季小满","#eac157"),
  gf_gourd_nine: art("九剑诛仙引","九剑","gourd",{ reqWeapon: "gourd" },32,9.6,"九宫剑阵绞杀两息半，收阵齐爆。","听潮崖献酒两壶，与陆醉翁对饮","#ffd783"),
  gf_mage_tide: art("沧溟覆海诀","覆海","mage",{ reqWeapon: "mage" },28,7.6,"九米海啸裹挟敌人，附加深寒迟缓与潮湿易伤。","法修真解，持杖或拂尘于东礁问道","#7acaff"),
  gf_mage_turtle: art("四象护身阵","四象","mage",{ genericTag: "通用灵阵" },22,10.5,"五息半内阵中减伤38%，将所受伤害化为三次震波。","直钩钓叟沙滩授阵","#61d6ba"),
  gf_body_wave: art("怒海翻江拳","翻江","body",{ reqArtOrWeapon: "body", genericTag: "通用拳法" },24,6.8,"三记重拳，每拳命中回复最大气血的5%。","在望潮镇东岸怒潮礁硬抗九重惊涛","#f49a58"),
  gf_misc_star: art("萤火流光诀","流光","any",{ genericTag: "通用奇门" },16,5.6,"五至七点萤火追踪敌首，五秒内对其暴击率+15%。","东海惊雷夜，阿萤相赠","#b5ec77")
};
export function createSeaArts(G, { dealHit, breakWind, nearestFoe }) {
  const { P, fx } = G;
  let turtle = null, armor = 0;
  function execute(id, { mul, lv }, target) {
    const yaw = P.face, origin = point(P), c = target ? point(target) : point(P,3);
    const dx = Math.sin(yaw), dz = Math.cos(yaw), y = b => G.groundH(b.x,b.z);
    const hit = (f,power,kb = 1,crit = 0,options) => dealHit(f, power * mul, dx, dz, kb, true, crit, options);
    function wave(length, color, scale) {
      fx.projectile({ kind: "crescent", x: P.x, y: P.y+.85, z: P.z, dx, dz, scale, color, speed: 16, life: length/16 });
    }
    P.castT = .5; P.combat = 4; G.sfx.cast();
    switch (id) {
      case "gf_sword_tide":
        repeat(G,3,.22,i => {
          const length = 4 + i*2, width = 1.5 + i*.6;
          wave(length,0x6be8ff,width); fx.slashArc(P.x,P.y,P.z,yaw,{ palette:"ice", radius:width });
          for (const f of strip(G,origin,yaw,length,width)) {
            f.wet = 5; hit(f, 1.35 * (i === 2 ? 1.45 : 1), i === 2 ? 8 : .5);
          }
        });
        break;
      case "gf_sword_thunder":
        fx.spiralThrust(P.x,P.y+1,P.z,yaw,{ palette:"thunder",length:10 });
        for (let n=1; n<=5; n++) {
          const b = point(origin,n*2,yaw);
          fx.thunderStrike(b.x,y(b),b.z,1.45); fx.runeCircle(b.x,y(b)+.09,b.z,1.25,3,{ palette:"thunder" });
        }
        repeat(G,7,.45,i => {
          for (const f of strip(G,origin,yaw,10,1.5)) {
            f.brk = 5; f.shock = 4;
            if (!i) breakWind(f);
            fx.sparkle(f.x,y(f)+.6,f.z,0xb28aff,6); hit(f,i ? .42 : 3.65,1,.4);
          }
        });
        break;
      case "gf_saber_tide":
        armor = .82; P.castT = .78; fx.shieldDome(P.x,P.y,P.z,1.6,.55,{ palette:"gold" });
        fx.schedule(.46, () => {
          wave(10,0xfdeb9b,2.2); fx.moltenSlash(origin.x,y(origin),origin.z,yaw,{ length:10,color:0x65f5ec });
          for (const f of strip(G,origin,yaw,10,2.3)) {
            const extra = f.shield > 0 || f.d.boss || f.d.elite;
            f.shield = 0; breakWind(f,"断海",1); hit(f,extra ? 5.6 : 3.7,7,0,{ pierce:true });
          }
        });
        break;
      case "gf_gourd_nine":
        fx.runeCircle(c.x,y(c)+.1,c.z,3.8,2.5,{palette:"gold"});
        repeat(G,9,.24,i => {
          const x = c.x + (i%3 - 1)*1.9, z = c.z + (Math.floor(i/3)-1)*1.9;
          fx.pillar(x,y(c),z,0xffdf81,.38);
          const a = Math.atan2(c.x-x,c.z-z);
          fx.projectile({ kind:"gourd_sword", x, y:y(c)+3.5, z, dx:Math.sin(a), dz:Math.cos(a), speed:9, life:.42, color:0xffdc62, gilded:true });
          for (const f of within(G,c,3.8)) hit(f,.52,.3);
        });
        fx.schedule(2.5,() => {
          fxSlaySwordLotusBloom(G,c.x,y(c),c.z,lv);
          for (const f of within(G,c,4)) { breakWind(f); hit(f,2.6,6); }
        });
        break;
      case "gf_mage_tide": {
        wave(9,0x498cff,3.25);
        const hits = new Set();
        repeat(G,9,.075,i => {
          const b = point(origin,i+1,yaw); fx.ring(b.x,y(b)+.25,b.z,3,0x86eaff,.27,true);
          for (const f of strip(G,origin,yaw,i+1,3.25)) {
            if (!hits.has(f)) { hits.add(f); hit(f,3.8,0); breakWind(f); }
            f.slowT = f.wet = f.soaked = 5;
            moveTo(f,point(f,.85,yaw));
          }
        });
        break;
      }
      case "gf_mage_turtle":
        turtle = { ...origin, t:5.5, left:3, mul };
        fx.runeCircle(P.x,P.y+.12,P.z,3.7,5.5,{palette:"ice"});
        for (let i=0; i<4; i++) {
          const b = point(P,3,i*Math.PI/2); fx.pillar(b.x,y(b),b.z,[0x84d8ff,0xffa943,0x6de3be,0xdfefff][i],5.5);
        }
        break;
      case "gf_body_wave":
        repeat(G,3,.24,i => {
          moveTo(P, point(P,.56,yaw));
          const b = point(P,1.45,yaw), victims = within(G,b,2.35+i*.35);
          fxBodySlamImpact(G,b.x,y(b),b.z,2.2+i*.4,lv);
          for (const f of victims) hit(f,1.38+i*.22,i === 2 ? 7 : .65);
          if (victims.length) heal(G,P.maxHp*.05);
        });
        break;
      case "gf_misc_star": {
        const targets = within(G,P,11).sort((a,b) => Number(!!b.d.boss)-Number(!!a.d.boss) || dist(P,a)-dist(P,b));
        for (let i=0; i<4+lv; i++) {
          const f = targets[i%(targets.length || 1)], a = yaw + (i - 2) * .19;
          fx.projectile({kind:"starbolt", x:P.x,y:P.y+1,z:P.z,dx:Math.sin(a),dz:Math.cos(a),speed:10,life:1.6,delay:i*.065,
            color:0xc6ff6b, homing:() => live(f) ? f : nearestFoe(11),
            hitTest(x,z) {
              const o = live(f) ? f : nearestFoe(11);
              if (!o || Math.hypot(o.x-x,o.z-z) > o.d.r+.52) return false;
              o.weakT = 5; fx.sparkle(o.x,y(o)+1,o.z,0xd1ff74,6); hit(o,.63,.45); return true;
            } });
        }
        break;
      }
    }
    return true;
  }
  return {
    execute,
    reset() { turtle = null; armor = 0; },
    update(dt) { armor -= dt; if (turtle && (turtle.t -= dt) <= 0) turtle = null; },
    armored: () => armor > 0,
    absorb(dmg) {
      if (!turtle || dist(P,turtle) > 3.7) return dmg;
      const zone = turtle;
      if (zone.left > 0) {
        zone.left--; fx.petKunTide(P.x,P.y,P.z,3.7);
        for (const f of within(G,P,3.7)) G.damageFoe(f,(P.atk*.85+dmg*.38)*zone.mul,false,0,0,0);
      }
      return dmg*.62;
    }
  };
}
