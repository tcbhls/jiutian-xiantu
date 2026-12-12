// 中州六诀（第四章元婴期新功法）。耗灵、冷却及器法合一交给功法主表，战斗状态只在当次战场有效。
// 升级：6 枚 128×128 国风高精图标 + Blender 5.3 精雕太虚剑门 / 天外紫金星陨 / 青铜蟠龙阵柱 / 随身天地熔炉金身 3D 演出。
import { THREE, VB, LAYER_FX, glowMat } from "./gfx.js";
import { getSwordBladeGeo } from "./vfx-meshes.js";
import { getCh4MeshGeo } from "./ch4-meshes.js";
import { dist, point, within, live, repeat, heal, glyph, lift } from "./combat-shapes.js";

const mkArtSvg = (body) =>
  "data:image/svg+xml;utf8," +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">${body}</svg>`);

const CH4_ART_ICONS = {
  // 九天星辰剑诀：北斗七星连珠与星辉坠世神剑
  gf_sword_star: mkArtSvg(
    `<polyline points="20,34 38,24 56,32 68,48 90,44 106,26" fill="none" stroke="#cdb4ff" stroke-width="4.5" stroke-linecap="round"/>` +
    `<polygon points="64,14 76,34 70,92 64,116 58,92 52,34" fill="#e8dcff" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/>` +
    `<rect x="42" y="34" width="44" height="10" rx="4" fill="#ffd978" stroke="#1c1816" stroke-width="4.5"/>` +
    `<circle cx="20" cy="34" r="5" fill="#fff6bd"/><circle cx="38" cy="24" r="5" fill="#fff6bd"/><circle cx="90" cy="44" r="5" fill="#fff6bd"/><circle cx="106" cy="26" r="6" fill="#ffd978"/>`
  ),
  // 赤焰裂山刀：三道崩裂熔岩火浪与赤金重刃
  gf_saber_flame: mkArtSvg(
    `<polygon points="22,108 38,54 54,108" fill="#ff5224" stroke="#1c1816" stroke-width="5" stroke-linejoin="round"/>` +
    `<polygon points="46,112 64,34 82,112" fill="#ff8a2b" stroke="#1c1816" stroke-width="5.5" stroke-linejoin="round"/>` +
    `<polygon points="74,108 90,52 106,108" fill="#ff5224" stroke="#1c1816" stroke-width="5" stroke-linejoin="round"/>` +
    `<path d="M104,16 C114,34 90,72 34,98 L22,84 C64,58 86,32 104,16 Z" fill="#fff0b8" stroke="#1c1816" stroke-width="6"/>`
  ),
  // 太虚万剑朝宗：太虚青玉飞仙剑门与万剑齐发
  gf_gourd_heaven: mkArtSvg(
    `<rect x="24" y="30" width="12" height="78" rx="3" fill="#64d8e8" stroke="#1c1816" stroke-width="5"/>` +
    `<rect x="92" y="30" width="12" height="78" rx="3" fill="#64d8e8" stroke="#1c1816" stroke-width="5"/>` +
    `<polygon points="14,32 64,14 114,32 106,42 22,42" fill="#ffd978" stroke="#1c1816" stroke-width="5.5" stroke-linejoin="round"/>` +
    `<polygon points="64,46 71,62 67,108 64,116 61,108 57,62" fill="#ffffff" stroke="#1c1816" stroke-width="4.5"/>` +
    `<polygon points="46,54 51,66 49,100 46,106 43,100 41,66" fill="#9beeff"/><polygon points="82,54 87,66 85,100 82,106 79,100 77,66" fill="#9beeff"/>`
  ),
  // 周天星陨术：周天星盘召唤紫金流火天外巨陨
  gf_mage_starfall: mkArtSvg(
    `<ellipse cx="64" cy="30" rx="44" ry="14" fill="none" stroke="#b394ff" stroke-width="5" stroke-dasharray="12 7"/>` +
    `<path d="M88,22 L108,12 M96,38 L114,26 M74,18 L92,8" stroke="#ffd56b" stroke-width="5" stroke-linecap="round"/>` +
    `<polygon points="62,40 90,54 94,84 72,108 42,104 30,76 40,48" fill="#52347a" stroke="#1c1816" stroke-width="6.5" stroke-linejoin="round"/>` +
    `<polygon points="62,48 80,60 74,84 52,88 44,66" fill="#b98eff"/><circle cx="60" cy="72" r="10" fill="#ffe885"/>`
  ),
  // 天地熔炉金身：三足赤铜八卦神炉燃起护体真火
  gf_body_furnace: mkArtSvg(
    `<path d="M36,38 C28,22 48,14 46,28 C54,10 74,10 82,28 C80,14 100,22 92,38 Z" fill="#ff7e26" stroke="#1c1816" stroke-width="5" stroke-linejoin="round"/>` +
    `<path d="M26,44 L102,44 L94,86 C90,98 38,98 34,86 Z" fill="#c95b28" stroke="#1c1816" stroke-width="6.5" stroke-linejoin="round"/>` +
    `<rect x="20" y="38" width="88" height="12" rx="5" fill="#ffd067" stroke="#1c1816" stroke-width="5"/>` +
    `<line x1="40" y1="94" x2="34" y2="114" stroke="#ffd067" stroke-width="8" stroke-linecap="round"/><line x1="88" y1="94" x2="94" y2="114" stroke="#ffd067" stroke-width="8" stroke-linecap="round"/>` +
    `<circle cx="64" cy="68" r="12" fill="#fff2a6"/>`
  ),
  // 天机困龙阵：四根青铜蟠龙阵柱与天机锁龙链
  gf_misc_dragon_trap: mkArtSvg(
    `<rect x="20" y="24" width="16" height="82" rx="4" fill="#357a6e" stroke="#1c1816" stroke-width="5.5"/>` +
    `<rect x="92" y="24" width="16" height="82" rx="4" fill="#357a6e" stroke="#1c1816" stroke-width="5.5"/>` +
    `<circle cx="28" cy="20" r="9" fill="#6fffd8" stroke="#1c1816" stroke-width="4"/><circle cx="100" cy="20" r="9" fill="#6fffd8" stroke="#1c1816" stroke-width="4"/>` +
    `<path d="M36,44 Q64,66 92,44 M36,78 Q64,56 92,78" fill="none" stroke="#ffd978" stroke-width="6" stroke-linecap="round"/>` +
    `<polygon points="64,46 78,64 64,82 50,64" fill="#8effdf" stroke="#1c1816" stroke-width="4.5"/>`
  )
};

function art(id, n, lb, school, gate, mp, cd, d, src, color) {
  return { n, lb, school, ...gate, mp, cd, d, src: "元婴期 · " + src, realm: 13, ic: CH4_ART_ICONS[id] || glyph(lb[0], color) };
}

export const CITY_ARTS = {
  gf_sword_star: art("gf_sword_star", "九天星辰剑诀", "星剑", "sword", { reqWeapon: "sword" }, 28, 7.2,
    "七星剑芒连坠，阵心必中暴击，末星引爆群剑。", "天机城与沈砚秋论阵，或竞拍珍本。", "#cdb4ff"),
  gf_saber_flame: art("gf_saber_flame", "赤焰裂山刀", "裂山", "saber", { reqWeapon: "saber" }, 26, 6.6,
    "三道地火裂隙向前推进，对沙尸、木傀、冰属或破甲敌人增伤35%。", "赤焰裂谷斩炎魔，或替阿古寻回弯刀。", "#ff7744"),
  gf_gourd_heaven: art("gf_gourd_heaven", "太虚万剑朝宗", "太虚", "gourd", { reqWeapon: "gourd" }, 36, 10.2,
    "背开剑门，四秒内向前倾泻十六柄飞剑，每剑命中回灵。", "与望星酒楼的陆醉翁论剑丸。", "#8ce1ff"),
  gf_mage_starfall: art("gf_mage_starfall", "周天星陨术", "星陨", "mage", { reqWeapon: "mage" }, 34, 9.4,
    "召紫金陨星砸落，击飞震晕群敌，落处燃起星火。", "了却沈砚秋与天工炉火之争。", "#a691ff"),
  gf_body_furnace: art("gf_body_furnace", "天地熔炉金身", "熔炉", "body", { reqArtOrWeapon: "body", genericTag: "通用体术" }, 24, 9.5,
    "化身熔炉六秒，减伤30%，每秒回复气血，灼烧近敌。", "天工城向炉婆婆请教，地火站桩洗髓。", "#ffd067"),
  gf_misc_dragon_trap: art("gf_misc_dragon_trap", "天机困龙阵", "困龙", "any", { genericTag: "通用困阵" }, 24, 10,
    "四柱锁敌四秒。首领改为迟缓60%并暴露破绽。", "沈砚秋阵道问答，或黄沙黑市购得阵图。", "#6fffd8")
};

function setLayerFx(root) {
  root.layers.set(LAYER_FX);
  root.traverse((o) => { if (o.isMesh) o.layers.set(LAYER_FX); });
}

const fire = { element: "fire" };

/* 《天机困龙阵》：四角拔地升起 Blender 5.3 精雕青铜蟠龙浮雕阵柱 + 绷紧天机锁龙金链 */
function dragonPillars(G, c, radius) {
  const y = G.groundH(c.x, c.z);
  const g = new THREE.Group();
  const pillarGeo = getCh4MeshGeo("bronzeDragonPillar", false);
  const pillarMat = glowMat(0xffffff, 0.92); pillarMat.vertexColors = true;
  const w = radius / Math.SQRT2;
  const chainVb = new VB();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * w, z = sz * w;
    const p = new THREE.Mesh(pillarGeo, pillarMat);
    p.userData.sharedGeo = true;
    p.position.set(x, 0, z);
    p.rotation.y = Math.atan2(-x, -z);
    g.add(p);
    // 四角向顺时针相邻阵柱 + 阵心交织双层发光锁龙链
    for (let k = 0; k < 22; k++) {
      const f = (k + 0.5) / 22, alongX = sx === sz;
      const cx = alongX ? x * (1 - 2 * f) : x;
      const cz = alongX ? z : z * (1 - 2 * f);
      chainVb.box(cx, 1.45 - 1.05 * f * (1 - f), cz, (2 * w) / 22, 0.085, 0.065, k % 2 ? 0x72ffd6 : 0xffd978, 0, alongX ? 0 : Math.PI / 2, (k % 2) * 0.45);
    }
    for (let k = 0; k < 10; k++) {
      const f = (k + 1) / 11;
      chainVb.box(x * (1 - f), 1.95 - 1.45 * f, z * (1 - f), 0.06, 0.06, (radius / 11) * 0.95, 0x84ffe3, 0.48, Math.atan2(-x, -z), 0);
    }
  }
  const chainMat = glowMat(0xffffff, 0.88); chainMat.vertexColors = true;
  const chains = chainVb.mesh(chainMat, false);
  const topSeal = new THREE.Mesh(new THREE.TorusGeometry(w * 0.92, 0.045, 6, 32), glowMat(0x72ffd6, 0.72));
  topSeal.rotation.x = Math.PI / 2; topSeal.position.y = 2.05;
  g.add(chains, topSeal);
  setLayerFx(g);
  g.position.set(c.x, y, c.z);
  G.fx.spawnMesh(g, {
    life: 4, disposeGeo: true,
    update: (_, k) => {
      g.scale.y = Math.min(1, k * 18, (1 - k) * 15);
      topSeal.rotation.z = k * 4.5;
      const fade = Math.min(1, (1 - k) * 10);
      pillarMat.opacity = 0.92 * fade;
      chainMat.opacity = (0.78 + 0.16 * Math.sin(k * 42)) * fade;
    }
  });
}

/* 《天地熔炉金身》：随身环绕主角 6 秒的立体赤铜八卦炉火罡罩 */
function spawnFurnaceAura(G, P) {
  const g = new THREE.Group();
  const v = new VB();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    v.box(Math.cos(a) * 0.92, 0.65, Math.sin(a) * 0.92, 0.24, 0.42, 0.055, i % 2 ? 0xd95b26 : 0xffbe4a, 0.12, -a, 0)
      .cone(Math.cos(a + 0.38) * 0.86, 0.36, Math.sin(a + 0.38) * 0.86, 0.13, 0.58, 0xff7824, 5);
  }
  const bodyMat = glowMat(0xffffff, 0.68); bodyMat.vertexColors = true;
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.04, 6, 24), glowMat(0xffd067, 0.82));
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.03, 6, 24), glowMat(0xff6e24, 0.75));
  ring1.rotation.x = Math.PI / 2; ring1.position.y = 0.92;
  ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.28;
  g.add(v.mesh(bodyMat, false), ring1, ring2);
  setLayerFx(g);
  g.position.set(P.x, P.y, P.z);
  G.fx.spawnMesh(g, {
    life: 6, disposeGeo: true,
    update: (_, k) => {
      g.position.set(P.x, P.y + 0.05 * Math.sin(k * 16), P.z);
      g.rotation.y = k * 8.5;
      ring1.rotation.z = -k * 12;
      const fade = k > 0.9 ? (1 - k) / 0.1 : Math.min(1, k * 12);
      bodyMat.opacity = 0.66 * fade;
      ring1.material.opacity = 0.82 * fade;
      ring2.material.opacity = 0.75 * fade;
    }
  });
}

export function createCityArts(G, { dealHit, breakWind, nearestFoe }) {
  const { P, fx, sfx } = G;
  let furnace = 0, trap = null;
  const ground = (c) => G.groundH(c.x, c.z);
  function restrain() {
    for (const f of within(G, trap, trap.r)) {
      const duration = Math.min(.15, trap.t);
      if (f.d.boss) {
        f.trapT = Math.max(f.trapT || 0, duration);
        f.weakT = Math.max(f.weakT || 0, duration);
      } else f.rootT = Math.max(f.rootT || 0, duration);
    }
  }
  function execute(id, { lv, mul }, target) {
    const o = point(P), face = P.face, c = target ? point(target) : point(P, 4);
    const y = ground(c);
    P.combat = 4; P.castT = .42;
    sfx.cast();
    if (id === "gf_sword_star") {
      fx.runeCircle(c.x, y, c.z, 3.6, 1.65, { palette: "thunder" });
      // 北斗七星连珠天象阵线
      const starV = new VB();
      const pts = [];
      for (let i = 0; i < 7; i++) {
        const b = i === 6 ? c : point(c, 1.48, face + (Math.PI * i) / 3);
        pts.push([b.x - c.x, b.z - c.z]);
        starV.blob(b.x - c.x, 0.14, b.z - c.z, 0.16, i === 6 ? 0xffe485 : 0xd8c4ff);
      }
      for (let i = 0; i < 6; i++) {
        const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % 6];
        const len = Math.hypot(x1 - x0, z1 - z0);
        starV.box((x0 + x1) * 0.5, 0.11, (z0 + z1) * 0.5, 0.055, 0.03, len, 0xb89eff, 0, Math.atan2(x1 - x0, z1 - z0), 0);
      }
      const sm = glowMat(0xffffff, 0.85); sm.vertexColors = true;
      const starMap = starV.mesh(sm, false);
      starMap.position.set(c.x, y + 0.04, c.z); setLayerFx(starMap);
      fx.spawnMesh(starMap, { life: 1.65, disposeGeo: true, update: (_, k) => { sm.opacity = 0.86 * (1 - k * k); } });

      repeat(G, 7, .19, (i) => {
        const b = i === 6 ? c : point(c, 1.48, face + (Math.PI * i) / 3);
        const h = ground(b), scale = i === 6 ? 3.45 : 2.35;
        const blade = new THREE.Mesh(getSwordBladeGeo(), glowMat(i === 6 ? 0xffdf8e : 0xcbc6ff, .96));
        blade.position.set(b.x, h + 5, b.z); blade.rotation.x = Math.PI / 2; blade.scale.setScalar(scale);
        blade.layers.set(LAYER_FX);
        fx.spawnMesh(blade, {
          life: .34, sharedGeo: true,
          update: (_, k) => {
            blade.position.y = h + .68 * scale + 4 * (1 - Math.min(1, k * 3)) ** 2;
            blade.material.opacity = Math.min(1, (1 - k) * 2.2);
          }
        });
        fx.pillar(b.x, h, b.z, i === 6 ? 0xffe596 : 0xd6c5ff, .34);
        if (i === 6) { sfx.boom(); fx.thunderStrike(c.x, y, c.z, 3.7); }
        for (const f of within(G, b, i === 6 ? 3.75 : 1.88)) {
          const core = dist(f, c) <= 1.15 + f.d.r;
          dealHit(f, mul * (i === 6 ? 1.85 : .56), 0, 0, i === 6 ? 6 : 0, true, core ? 1 : 0);
        }
      }, .15);
    } else if (id === "gf_saber_flame") {
      for (const angle of [face - .43, face, face + .43]) {
        const hit = new Set();
        repeat(G, 5, .095, (i) => {
          const b = point(o, .95 + i * 1.75, angle), hb = ground(b);
          fx.moltenSlash(b.x, hb, b.z, angle, { length: 2, life: .58 });
          // 立体熔岩裂山火刺簇拔地而起
          const spV = new VB()
            .cone(0, 0.48 + i * 0.08, 0, 0.28, 0.96 + i * 0.16, 0xff6e24, 5)
            .cone(-0.22, 0.28, 0.12, 0.16, 0.56, 0xffcf5c, 4, 0, 0, 0.28)
            .cone(0.22, 0.28, -0.12, 0.16, 0.56, 0x3b1c1e, 4, 0, 0, -0.28);
          const spM = glowMat(0xffffff, 0.9); spM.vertexColors = true;
          const sp = spV.mesh(spM, false);
          sp.position.set(b.x, hb, b.z); sp.rotation.y = angle; setLayerFx(sp);
          fx.spawnMesh(sp, {
            life: .44, disposeGeo: true,
            update: (_, k) => {
              sp.scale.y = k < 0.22 ? k / 0.22 : Math.max(0.05, 1 - (k - 0.22) * 1.1);
              spM.opacity = 0.92 * (1 - k * k);
            }
          });
          for (const f of within(G, b, 1.07)) if (!hit.has(f)) {
            hit.add(f);
            const bonus = f.kind === "sand_corpse" || f.d.model === "puppet" || f.d.element === "ice" || f.brk > 0;
            dealHit(f, 1.48 * mul * (bonus ? 1.35 : 1), Math.sin(angle), Math.cos(angle), 3.5, true, 0, fire);
          }
        });
      }
    } else if (id === "gf_gourd_heaven") {
      const gate = point(o, -1.05, face);
      const gy = ground(gate);
      fx.runeCircle(gate.x, P.y + 1.2, gate.z, 1.5, 4, { palette: "sword" });
      // 主角背后矗立 Blender 5.3 精雕立体【太虚青玉飞仙剑门】
      const gateGroup = new THREE.Group();
      const gm = glowMat(0xffffff, 0.88); gm.vertexColors = true;
      const gateMesh = new THREE.Mesh(getCh4MeshGeo("taixuSwordGate", false), gm);
      gateMesh.userData.sharedGeo = true;
      const portalDisc = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.82, 24), glowMat(0x9bf4ff, 0.65));
      portalDisc.position.y = 1.38;
      gateGroup.add(gateMesh, portalDisc);
      setLayerFx(gateGroup);
      gateGroup.position.set(gate.x, gy, gate.z);
      gateGroup.rotation.y = face;
      fx.spawnMesh(gateGroup, {
        life: 4.1, disposeGeo: true,
        update: (_, k) => {
          const pop = Math.min(1, k * 14, (1 - k) * 10);
          gateGroup.scale.setScalar(0.95 * pop + 0.05);
          portalDisc.rotation.z = k * 14;
          gm.opacity = 0.88 * pop;
          portalDisc.material.opacity = 0.65 * pop;
        }
      });

      repeat(G, 16, .25, (i) => {
        const offset = ((i * 7) % 16 - 7.5) / 7.5, angle = face + offset * .65;
        const start = point(gate, offset * 1.25, face + Math.PI / 2);
        const t = nearestFoe(13, 1.18);
        fx.projectile({
          kind: "gourd_sword", gilded: true, x: start.x, y: ground(start) + 1.8, z: start.z,
          dx: Math.sin(angle), dz: Math.cos(angle), h: 1, speed: 18, life: .87, color: 0xbfdaff,
          homing: () => (live(t) ? t : nearestFoe(13, 1.18)),
          hitTest(x, z, p) {
            for (const f of G.foes) if (live(f) && Math.hypot(f.x - x, f.z - z) < .57 + f.d.r) {
              dealHit(f, .54 * mul, p.dx, p.dz, .65, true); heal(G, 0, 1.5); return true;
            }
            return false;
          }
        });
      });
    } else if (id === "gf_mage_starfall") {
      const r = 4.3 + lv * .22;
      fx.runeCircle(c.x, y, c.z, r, .85, { palette: "thunder" });
      // 高空展开周天星盘 + Blender 5.3 精雕天外紫金巨陨石拖尾轰落
      const skyDial = new THREE.Mesh(new THREE.RingGeometry(r * 0.45, r * 0.78, 24), glowMat(0xc49eff, 0.76));
      skyDial.rotation.x = Math.PI / 2; skyDial.position.set(c.x, y + 7.2, c.z); skyDial.layers.set(LAYER_FX);
      fx.spawnMesh(skyDial, {
        life: .85, disposeGeo: true,
        update: (_, k) => { skyDial.rotation.z = k * 6; skyDial.material.opacity = 0.78 * (1 - k * k); }
      });

      const metGroup = new THREE.Group();
      const mm = glowMat(0xffffff, 0.95); mm.vertexColors = true;
      const meteor = new THREE.Mesh(getCh4MeshGeo("starMeteor", false), mm);
      meteor.userData.sharedGeo = true;
      const tailCone = new THREE.Mesh(new THREE.ConeGeometry(1.15, 3.6, 10), glowMat(0xff9e3d, 0.58));
      tailCone.position.y = 1.9;
      metGroup.add(meteor, tailCone);
      setLayerFx(metGroup);
      metGroup.position.set(c.x - 1.8, y + 7.4, c.z - 1.4);
      fx.spawnMesh(metGroup, {
        life: .8, disposeGeo: true,
        update: (_, k) => {
          const drop = k * k;
          metGroup.position.set(c.x - 1.8 * (1 - drop), y + 7.4 * (1 - drop), c.z - 1.4 * (1 - drop));
          meteor.rotation.set(k * 5.2, k * 6.4, 0);
          tailCone.material.opacity = 0.62 * (1 - k * 0.5);
        }
      });

      repeat(G, 1, 0, () => {
        sfx.boom(); fx.bossLeapSlam(c.x, y, c.z, r, "fire"); fx.thunderStrike(c.x, y, c.z, r);
        fx.runeCircle(c.x, y, c.z, r, 3, { palette: "fire" });
        for (const f of within(G, c, r)) {
          breakWind(f); lift(f, 1.15); dealHit(f, mul * 3.95, 0, 0, 4, true, 0, fire);
        }
        repeat(G, 6, .5, () => {
          fx.ring(c.x, y + .15, c.z, r, 0xff9a36, .42, true);
          for (const f of within(G, c, r)) dealHit(f, .42 * mul, 0, 0, 0, true, 0, fire);
        }, .5);
      }, .8);
    } else if (id === "gf_body_furnace") {
      furnace = 6;
      spawnFurnaceAura(G, P);
      // 起手一轮炉火，此后每半秒扩散，整秒疗伤。
      repeat(G, 13, .5, (i) => {
        if (i && !(i % 2)) heal(G, P.maxHp * (.018 + .004 * lv));
        fx.ring(P.x, P.y + .26, P.z, 2.65, 0xffa433, .42, true);
        for (const f of within(G, P, 2.65)) dealHit(f, .34 * mul, 0, 0, 0, true, 0, fire);
      });
    } else if (id === "gf_misc_dragon_trap") {
      const r = 3.4 + lv * .2;
      trap = { ...c, r, t: 4 }; restrain();
      fx.runeCircle(c.x, y, c.z, r, 4, { palette: "wood" });
      dragonPillars(G, c, r);
      for (const f of within(G, c, r)) dealHit(f, 1.2 * mul, 0, 0, 0, true);
    }
    return true;
  }
  return {
    execute, hurtMul: () => (furnace > 1e-7 ? .7 : 1),
    update(dt) {
      furnace = Math.max(0, furnace - dt);
      if (trap) { trap.t -= dt; if (trap.t <= 1e-7) trap = null; else restrain(); }
    },
    reset() { furnace = 0; trap = null; }
  };
}
