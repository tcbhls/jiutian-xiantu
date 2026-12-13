// 同心合击：双人起势、阵心落击、余势。以同伴的战斗帧为钟，不挂墙钟回调。
// 所有光效走既有特效池（挂 LAYER_FX 并按生命周期自动释放）；落点在起势时锁定，剑影穿过多少怪都不会额外结算。
import { THREE, glowMat, LAYER_FX } from "./gfx.js";
import { getSwordBladeGeo, getCrescentWaveGeo } from "./vfx-meshes.js";
import { getCh5MeshGeo } from "./ch5-meshes.js";

const mkSvg = (b) => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">${b}</svg>`);

/** 七大道侣双人同心合击奥义专属高精矢量徽记（供红尘卷与图鉴展示，零白底深墨描边） */
export const BOND_ICONS = {
  gqh: mkSvg(`<circle cx="64" cy="64" r="46" fill="#183c48" stroke="#1c1816" stroke-width="6"/><polygon points="98,20 108,30 46,92 34,92 34,80" fill="#b8f2ff" stroke="#1c1816" stroke-width="5"/><polygon points="30,20 94,80 94,92 82,92 20,30" fill="#ffe89e" stroke="#1c1816" stroke-width="5"/><circle cx="64" cy="60" r="10" fill="#ffffff" stroke="#1c1816" stroke-width="3.5"/>`),
  ycs: mkSvg(`<circle cx="64" cy="64" r="46" fill="#143a62" stroke="#1c1816" stroke-width="6"/><path d="M20,76 C38,44 74,44 106,68 C82,96 42,102 20,76 Z" fill="#5cd6ff" stroke="#1c1816" stroke-width="5"/><polygon points="44,18 52,58 44,96 36,58" fill="#e8fbff" stroke="#1c1816" stroke-width="4.5"/><polygon points="84,26 92,64 84,100 76,64" fill="#9ef0ff" stroke="#1c1816" stroke-width="4.5"/>`),
  ay:  mkSvg(`<circle cx="64" cy="64" r="46" fill="#183e36" stroke="#1c1816" stroke-width="6"/><polygon points="46,32 82,32 92,64 78,94 50,94 36,64" fill="#2c786c" stroke="#1c1816" stroke-width="5.5"/><circle cx="64" cy="64" r="15" fill="#ffe878"/><circle cx="28" cy="36" r="6" fill="#8effb4"/><circle cx="100" cy="40" r="6" fill="#8effb4"/><circle cx="96" cy="92" r="5" fill="#ffe878"/>`),
  lsn: mkSvg(`<polygon points="64,12 102,28 114,64 102,100 64,114 26,100 14,64 26,28" fill="#4e261c" stroke="#1c1816" stroke-width="6"/><polygon points="64,24 92,36 102,64 92,92 64,102 36,92 26,64 36,36" fill="none" stroke="#ffd86e" stroke-width="5"/><rect x="52" y="52" width="24" height="24" fill="#ffd86e" stroke="#1c1816" stroke-width="4"/>`),
  jsh: mkSvg(`<circle cx="64" cy="64" r="46" fill="#18422e" stroke="#1c1816" stroke-width="6"/><polygon points="64,20 80,56 64,88 48,56" fill="#7ef5b8" stroke="#1c1816" stroke-width="5"/><polygon points="28,44 56,60 48,90 24,72" fill="#4ed492" stroke="#1c1816" stroke-width="4.5"/><polygon points="100,44 104,72 80,90 72,60" fill="#4ed492" stroke="#1c1816" stroke-width="4.5"/><circle cx="64" cy="60" r="9" fill="#fff8cc"/>`),
  jxm: mkSvg(`<circle cx="64" cy="64" r="46" fill="#1b2c40" stroke="#1c1816" stroke-width="6"/><polygon points="64,10 72,46 64,114 56,46" fill="#ffd86e" stroke="#1c1816" stroke-width="5"/><polygon points="14,64 50,56 114,64 50,72" fill="#8ee8ff" stroke="#1c1816" stroke-width="5"/><circle cx="64" cy="64" r="9" fill="#ffffff" stroke="#1c1816" stroke-width="3.5"/>`),
  zfy: mkSvg(`<circle cx="64" cy="64" r="46" fill="#3a1024" stroke="#1c1816" stroke-width="6"/><polygon points="64,16 80,54 64,92 48,54" fill="#ff3668" stroke="#1c1816" stroke-width="5.5"/><polygon points="26,38 56,58 48,92 22,72" fill="#e62256" stroke="#1c1816" stroke-width="5"/><polygon points="102,38 106,72 80,92 72,58" fill="#e62256" stroke="#1c1816" stroke-width="5"/><ellipse cx="64" cy="64" rx="42" ry="14" fill="none" stroke="#ffe27a" stroke-width="4.5"/>`)
};

const MOVES = {
  gqh: { palette: "sword", r: 3.3, beats: [1.1, 1.1, 1.8], gap: .16, kind: "sword" },
  ycs: { palette: "ice", r: 4, beats: [1.45, 2.15], gap: .3, kind: "crescent" },
  ay:  { palette: "wood", r: 3.5, beats: [1.2, 1.95], gap: .33, kind: "starbolt" },
  lsn: { palette: "gold", r: 3.4, beats: [1, 2.4], gap: .36, kind: "starbolt" },
  jsh: { palette: "wood", r: 3, beats: [2.6], kind: "starbolt" },
  jxm: { palette: "ice", r: 2.8, beats: [1, 1, 1, 1.5], gap: .13, kind: "sword" },
  zfy: { palette: "blood", r: 3.6, beats: [1.6, 2.2], gap: .32, kind: "crescent" }
};

function markFx(obj) {
  obj.traverse(o => { o.layers.set(LAYER_FX); o.frustumCulled = false; });
  return obj;
}

export const targetable = f => !f.dead && !f.removed && !f.duel && !(f.hiddenT > 0);

export function beginBond(G, ent, target, name) {
  const { P, fx, sfx, ui, groundH } = G;
  const { id, c } = ent, { x, z } = target;
  const move = MOVES[id], y = groundH(x,z), color = c.blade;
  ui.toast(`同心合击 · ${c.n}「${name}」`);
  sfx.rain();
  fx.runeCircle(x,y,z,move.r,.86,{ palette:move.palette, rotSpeed:-2.6 });
  const linkGrp = new THREE.Group();
  for (const [i, source] of [P, ent].entries()) {
    const sy = groundH(source.x, source.z);
    const dx = x-source.x, dz = z-source.z, d = Math.hypot(dx,dz) || 1;
    fx.castSword(source.x,sy,source.z,Math.atan2(dx,dz),move.palette);
    fx.projectile({ kind:move.kind, color:i ? color : 0xfff1c5,
      x:source.x, y:sy+1.1, z:source.z,
      dx:dx/d, dz:dz/d, h:1, speed:d/.32, life:.32, tilt:i ? .5 : -.5 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.032, 6, 22), glowMat(i ? color : 0xffe488, 0.86));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(source.x, sy + 0.08, source.z);
    linkGrp.add(ring);
  }
  const pdx = ent.x - P.x, pdz = ent.z - P.z, pd = Math.hypot(pdx, pdz);
  if (pd > 0.25 && pd < 14) {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, pd, 6).rotateX(Math.PI / 2), glowMat(color, 0.72));
    beam.position.set((P.x + ent.x) * 0.5, (groundH(P.x, P.z) + groundH(ent.x, ent.z)) * 0.5 + 1.02, (P.z + ent.z) * 0.5);
    beam.rotation.y = Math.atan2(pdx, pdz);
    linkGrp.add(beam);
  }
  markFx(linkGrp);
  fx.spawnMesh(linkGrp, {
    life: 0.42, disposeGeo: true,
    update: (_, k) => {
      linkGrp.children.forEach(ch => { ch.material.opacity = 0.84 * (1 - k); });
    }
  });
  return { id, x, y, z, move, color, atk:P.atk, epoch:G.combatEpoch, wait:.32, beat:0 };
}

function flourish(G, spell) {
  const { id, x, y, z, move, color, beat } = spell;
  const { fx, P, sfx } = G;
  const { r, palette } = move;
  fx.ring(x,y+.08,z,r,color,.36,true);
  const arc = (face, tilt) => fx.slashArc(x,y,z,face,{ palette, tilt, radius:r, life:.3 });
  switch (id) {
    case "gqh": {
      if (!beat) {
        fx.swordArray(x,y,z,r);
        const crown = new THREE.Group();
        crown.position.set(x, y + 2.8, z);
        for (let s = 0; s < 6; s++) {
          const ang = s * Math.PI / 3;
          const sw = new THREE.Mesh(getSwordBladeGeo(), glowMat(s % 2 ? 0xffe89c : color, 0.92));
          sw.userData.sharedGeo = true;
          sw.scale.set(1.35, 1.35, 1.65);
          sw.position.set(Math.cos(ang) * 1.45, 0, Math.sin(ang) * 1.45);
          sw.rotation.x = Math.PI / 2;
          crown.add(sw);
        }
        markFx(crown);
        fx.spawnMesh(crown, {
          life: 0.58, disposeGeo: true,
          update: (_, k) => {
            crown.rotation.y = k * 4.2;
            crown.position.y = y + 2.8 * (1 - Math.min(1, k * 1.45)) + 0.35;
            const fade = Math.min(1, (1 - k) * 3);
            crown.children.forEach(ch => { ch.material.opacity = 0.92 * fade; });
          }
        });
      }
      for (let i=0;i<3;i++) {
        const a = i*2*Math.PI/3+beat*.65, dx = Math.cos(a), dz = Math.sin(a);
        fx.projectile({kind:"sword", x:x-dx*2, y:y+4, z:z-dz*2, dx, dz, speed:9, life:.29, color});
      }
      break;
    }
    case "ycs": {
      if (beat) {
        fx.petKunTide(x,y,z,r);
        const waves = new THREE.Group();
        waves.position.set(x, y + 0.65, z);
        for (const dir of [-1, 1]) {
          const wv = new THREE.Mesh(getCrescentWaveGeo({ radius: 1.95, tube: 0.14 }), glowMat(dir > 0 ? 0x8ef2ff : 0xffffff, 0.88));
          wv.userData.sharedGeo = true;
          wv.rotation.set(Math.PI / 2, 0, dir > 0 ? 0 : Math.PI);
          waves.add(wv);
        }
        markFx(waves);
        fx.spawnMesh(waves, {
          life: 0.56, disposeGeo: true,
          update: (_, k) => {
            waves.rotation.y = k * 7.2;
            waves.scale.setScalar(0.75 + k * 1.15);
            waves.children.forEach(ch => { ch.material.opacity = 0.88 * (1 - k); });
          }
        });
      } else { arc(0,.16); arc(Math.PI,-.16); }
      break;
    }
    case "ay": {
      if (!beat) {
        const lamp = new THREE.Group();
        lamp.position.set(x, y + 1.55, z);
        const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), glowMat(0xffe878, 0.92));
        const cage = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.035, 6, 8), glowMat(0x6ef5b8, 0.86));
        const cage2 = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.035, 6, 8), glowMat(0xffe27a, 0.82));
        cage2.rotation.y = Math.PI / 2;
        lamp.add(core, cage, cage2); markFx(lamp);
        fx.spawnMesh(lamp, {
          life: 0.66, disposeGeo: true,
          update: (_, k) => {
            lamp.rotation.y = k * 6.5;
            core.scale.setScalar(0.85 + Math.sin(k * Math.PI) * 0.55);
            const fade = Math.min(1, (1 - k) * 2.8);
            core.material.opacity = 0.92 * fade; cage.material.opacity = 0.86 * fade; cage2.material.opacity = 0.82 * fade;
          }
        });
        for (let i=0;i<8;i++) {
          const a = i*Math.PI/4;
          fx.add({x:x+r*Math.sin(a), y:y+1.2, z:z+r*Math.cos(a), vx:-r*Math.sin(a)/move.gap,
            vy:-1.5, vz:-r*Math.cos(a)/move.gap, life:.38, size:.2, color, color2:0xffffff, glow:1});
        }
      } else {
        fx.sparkle(x,y+.8,z,color,24);
      }
      break;
    }
    case "lsn": {
      if (!beat) {
        fx.runeCircle(x,y,z,r*.62,.68,{ palette,rotSpeed:4 });
        const pillars = new THREE.Group();
        pillars.position.set(x, y, z);
        for (let s = 0; s < 4; s++) {
          const ang = s * Math.PI / 2 + Math.PI / 4;
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 2.2, 8), glowMat(s % 2 ? 0xffd86e : 0x7ef2c8, 0.86));
          col.position.set(Math.cos(ang) * (r * 0.68), 1.1, Math.sin(ang) * (r * 0.68));
          pillars.add(col);
        }
        markFx(pillars);
        fx.spawnMesh(pillars, {
          life: 0.68, disposeGeo: true,
          update: (_, k) => {
            pillars.scale.y = Math.min(1, k * 5);
            pillars.rotation.y = k * 1.4;
            const fade = Math.min(1, (1 - k) * 2.6);
            pillars.children.forEach(ch => { ch.material.opacity = 0.86 * fade; });
          }
        });
      } else {
        fx.baguaSkyStrike(x,y,z,r,{ palette,color });
      }
      break;
    }
    case "jsh": {
      fx.petLuanHeal(P.x,P.y,P.z);
      fx.shieldDome(P.x,P.y,P.z,1.9,.65,{palette});
      fx.pillar(x,y,z,color,.62); sfx.heal();
      const lMat = glowMat(0x7effc4, 0.88);
      const lotus = new THREE.Mesh(getCh5MeshGeo("xuelianBloom", false), lMat);
      lotus.userData.sharedGeo = true; lotus.layers.set(LAYER_FX);
      lotus.position.set(P.x, P.y + 0.05, P.z);
      fx.spawnMesh(lotus, {
        life: 0.64, disposeGeo: false,
        update: (_, k) => {
          const s = 1.28 * (0.65 + Math.sin(k * Math.PI * 0.6) * 0.45);
          lotus.scale.set(s, s * 0.9, s);
          lotus.rotation.y = k * 2.6;
          lMat.opacity = 0.88 * (1 - k);
        }
      });
      break;
    }
    case "jxm": {
      arc(beat*Math.PI/2,beat%2 ? -.85 : .85);
      const ang = beat * Math.PI / 2;
      const sw = new THREE.Mesh(getSwordBladeGeo(), glowMat(beat % 2 ? 0xffdf78 : 0x8ae8ff, 0.94));
      sw.userData.sharedGeo = true; sw.layers.set(LAYER_FX);
      sw.scale.set(1.6, 1.6, 2.2);
      sw.rotation.y = ang + Math.PI;
      fx.spawnMesh(sw, {
        life: 0.34, disposeGeo: false,
        update: (_, k) => {
          const d = (1 - k * 1.8) * r * 0.85;
          sw.position.set(x + Math.sin(ang) * d, y + 1.05, z + Math.cos(ang) * d);
          sw.material.opacity = 0.94 * (1 - k);
        }
      });
      if (beat===3) fx.spiralThrust(x,y,z,Math.atan2(P.x-x,P.z-z),{palette,color,length:r});
      break;
    }
    case "zfy": {
      for (let i=0;i<3;i++) arc(i*2*Math.PI/3+beat*Math.PI/3,beat ? -.8 : .6);
      const bMat = glowMat(0xffffff, 0.92); bMat.vertexColors = true;
      const lotus = new THREE.Mesh(getCh5MeshGeo("xuelianBloom", false), bMat);
      lotus.userData.sharedGeo = true; lotus.layers.set(LAYER_FX);
      lotus.position.set(x, y + 0.04, z);
      const sc0 = beat ? 1.75 : 1.15;
      fx.spawnMesh(lotus, {
        life: 0.62, disposeGeo: false,
        update: (_, k) => {
          const s = sc0 * (0.55 + Math.sin(Math.min(1, k * 2.2) * Math.PI * 0.5) * 0.65);
          lotus.scale.set(s, s * (0.82 + 0.3 * k), s);
          lotus.rotation.y = k * 3.0 * (beat ? -1 : 1);
          bMat.opacity = 0.92 * (1 - k);
        }
      });
      if (beat) fx.pillar(x,y,z,color,.45);
      break;
    }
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
