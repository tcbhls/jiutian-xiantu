// 同心合击：双人起势、阵心落击、余势。以同伴的战斗帧为钟，不挂墙钟回调。
// 所有光效走既有特效池；落点在起势时锁定，剑影穿过多少怪都不会额外结算。
const MOVES = {
  gqh: { palette: "sword", r: 3.3, beats: [1.1, 1.1, 1.8], gap: .16, kind: "sword" },
  ycs: { palette: "ice", r: 4, beats: [1.45, 2.15], gap: .3, kind: "crescent" },
  ay:  { palette: "wood", r: 3.5, beats: [1.2, 1.95], gap: .33, kind: "starbolt" },
  lsn: { palette: "gold", r: 3.4, beats: [1, 2.4], gap: .36, kind: "starbolt" },
  jsh: { palette: "wood", r: 3, beats: [2.6], kind: "starbolt" },
  jxm: { palette: "ice", r: 2.8, beats: [1, 1, 1, 1.5], gap: .13, kind: "sword" },
  zfy: { palette: "blood", r: 3.6, beats: [1.6, 2.2], gap: .32, kind: "crescent" }
};

export const targetable = f => !f.dead && !f.removed && !f.duel && !(f.hiddenT > 0);

export function beginBond(G, ent, target, name) {
  const { P, fx, sfx, ui, groundH } = G;
  const { id, c } = ent, { x, z } = target;
  const move = MOVES[id], y = groundH(x,z), color = c.blade;
  ui.toast(`同心合击 · ${c.n}「${name}」`);
  sfx.rain();
  fx.runeCircle(x,y,z,move.r,.86,{ palette:move.palette, rotSpeed:-2.6 });
  for (const [i,source] of [P,ent].entries()) {
    const dx = x-source.x, dz = z-source.z, d = Math.hypot(dx,dz) || 1;
    fx.castSword(source.x,groundH(source.x,source.z),source.z,Math.atan2(dx,dz),move.palette);
    fx.projectile({ kind:move.kind, color:i ? color : 0xfff1c5,
      x:source.x, y:groundH(source.x,source.z)+1.1, z:source.z,
      dx:dx/d, dz:dz/d, h:1, speed:d/.32, life:.32, tilt:i ? .5 : -.5 });
  }
  return { id, x, y, z, move, color, atk:P.atk, epoch:G.combatEpoch, wait:.32, beat:0 };
}

function flourish(G, spell) {
  const { id, x, y, z, move, color, beat } = spell;
  const { fx, P, sfx } = G;
  const { r, palette } = move;
  fx.ring(x,y+.08,z,r,color,.36,true);
  const arc = (face, tilt) => fx.slashArc(x,y,z,face,{ palette, tilt, radius:r, life:.3 });
  switch (id) {
    case "gqh":
      if (!beat) fx.swordArray(x,y,z,r);
      for (let i=0;i<3;i++) {
        const a = i*2*Math.PI/3+beat*.65, dx = Math.cos(a), dz = Math.sin(a);
        fx.projectile({kind:"sword", x:x-dx*2, y:y+4, z:z-dz*2, dx, dz, speed:9, life:.29, color});
      }
      break;
    case "ycs":
      if (beat) fx.petKunTide(x,y,z,r);
      else { arc(0,.16); arc(Math.PI,-.16); }
      break;
    case "ay":
      // 八枚萤火沿着因果线收拢，第二拍在阵心迸散。
      if (beat) fx.sparkle(x,y+.8,z,color,24);
      else for (let i=0;i<8;i++) {
        const a = i*Math.PI/4;
        fx.add({x:x+r*Math.sin(a), y:y+1.2, z:z+r*Math.cos(a), vx:-r*Math.sin(a)/move.gap,
          vy:-1.5, vz:-r*Math.cos(a)/move.gap, life:.38, size:.2, color, color2:0xffffff, glow:1});
      }
      break;
    case "lsn":
      if (beat) fx.baguaSkyStrike(x,y,z,r,{ palette,color });
      else fx.runeCircle(x,y,z,r*.62,.68,{ palette,rotSpeed:4 });
      break;
    case "jsh":
      fx.petLuanHeal(P.x,P.y,P.z);
      fx.shieldDome(P.x,P.y,P.z,1.9,.65,{palette});
      fx.pillar(x,y,z,color,.62); sfx.heal();
      break;
    case "jxm":
      arc(beat*Math.PI/2,beat%2 ? -.85 : .85);
      if (beat===3) fx.spiralThrust(x,y,z,Math.atan2(P.x-x,P.z-z),{palette,color,length:r});
      break;
    case "zfy":
      for (let i=0;i<3;i++) arc(i*2*Math.PI/3+beat*Math.PI/3,beat ? -.8 : .6);
      if (beat) fx.pillar(x,y,z,color,.45);
      break;
  }
}

// 每拍限定一次范围判定；击杀若引发场景切换，当拍余下的敌人也不再命中。
export function advanceBond(G, spell, dt) {
  const { id, x, z, move, epoch } = spell;
  const { P } = G;
  spell.wait -= dt;
  while (spell.wait <= 0) {
    if (epoch !== G.combatEpoch || P.dead || G.inDuel()) return null;
    flourish(G,spell);
    let drain = 0;
    for (const f of [...G.foes]) {
      const dx = f.x-x, dz = f.z-z, d = Math.hypot(dx,dz);
      if (!targetable(f) || d > move.r+f.d.r) continue;
      const before = f.hp, damage = spell.atk*move.beats[spell.beat];
      const push = id==="ycs" && spell.beat ? 6 : 1;
      G.damageFoe(f,damage,false,dx/(d||1),dz/(d||1),push,{
        bond:id, element:id==="zfy" ? "fire" : undefined, pierce:id==="jxm"
      });
      if (epoch !== G.combatEpoch || P.dead || G.inDuel()) return null;
      if (before <= f.hp) continue;
      if (id==="zfy") drain += (before-f.hp)*.12;
      if (id==="ay") f.brk = Math.max(f.brk||0,4);
      if (id==="ycs") f.soaked = Math.max(f.soaked||0,3);
      if (id==="lsn") f.trapT = Math.max(f.trapT||0,2.4);
    }
    if (!spell.beat && id==="gqh") P.mp = Math.min(P.maxMp,P.mp+P.maxMp*.08);
    if (!spell.beat && id==="lsn") P.shield = Math.min(P.maxHp,P.shield+P.maxHp*.08);
    if (id==="jsh" || drain>0) {
      const gain = Math.min(P.maxHp-P.hp,id==="jsh" ? P.maxHp*.15 : Math.min(drain,P.maxHp*.04));
      if (gain>0) {
        P.hp += gain;
        G.ui.float("+"+Math.round(gain), {x:P.x,y:P.y+2,z:P.z}, "heal");
      }
    }
    if (++spell.beat >= move.beats.length) return null;
    spell.wait += move.gap;
  }
  return spell;
}
