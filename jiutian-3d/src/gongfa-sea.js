// 第三章《东海·蓬莱》金丹期八门新功法：高精国风仙侠矢量图标 + Blender 5.3 & Google Flow 3D 立体神通特效。
// 严格保持耗灵、冷却、器法合一、伤害倍率、控制状态与四象反震结算 100% 不变。
import { THREE, LAYER_FX, glowMat } from "./gfx.js";
import { VFX_ASSETS } from "./fx.js";
import { point, within, strip, repeat, heal, moveTo, live, glyph, dist } from "./combat-shapes.js";
import { fxBodySlamImpact, fxSlaySwordLotusBloom } from "./gongfa-vfx.js";
import { getSwordBladeGeo, getPillarGeo, getVortexGeo, createLightningBoltGeo } from "./vfx-meshes.js";
import { createFlowScrollMat, createLightningMat } from "./vfx-shaders.js";
import { markFxTree, makeV080FxMesh } from "./special-weapon-vfx.js";

const mkSvg = (b) => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">${b}</svg>`);

/* ---------- 第三章 8 门金丹期功法专属高精国风仙侠矢量图标（统一 #1c1816 深墨描边 + 流派灵光 + #fff5e6 象牙高光） ---------- */
export const SEA_ICONS = {
  // 1. 碧海潮生剑：三叠翻涌碧海浪涛 + 破浪冰晶仙剑锋芒
  gf_sword_tide: mkSvg(`<path d="M12,92 Q34,72 58,88 T114,82 L114,112 L12,112 Z" fill="#18689e" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/><path d="M16,74 Q42,52 68,70 T112,60" fill="none" stroke="#1c1816" stroke-width="13" stroke-linecap="round"/><path d="M16,74 Q42,52 68,70 T112,60" fill="none" stroke="#58dcff" stroke-width="7" stroke-linecap="round"/><path d="M22,94 Q46,78 72,94 T108,88" fill="none" stroke="#c8fbff" stroke-width="4" stroke-linecap="round"/><line x1="20" y1="104" x2="40" y2="84" stroke="#1c1816" stroke-width="13" stroke-linecap="round"/><line x1="20" y1="104" x2="40" y2="84" stroke="#e0b34a" stroke-width="6" stroke-linecap="round"/><polygon points="38,76 106,14 114,22 50,88" fill="#a8f6ff" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/><line x1="46" y1="80" x2="108" y2="20" stroke="#fff5e6" stroke-width="4" stroke-linecap="round"/>`),

  // 2. 紫霄剑雷：紫金雷龙盘剑贯空 + 焦土紫电裂痕
  gf_sword_thunder: mkSvg(`<ellipse cx="64" cy="102" rx="46" ry="13" fill="#281844" stroke="#1c1816" stroke-width="6"/><polygon points="64,10 76,36 71,94 64,106 57,94 52,36" fill="#b98eff" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/><line x1="64" y1="18" x2="64" y2="96" stroke="#fff5e6" stroke-width="4"/><rect x="44" y="32" width="40" height="9" rx="3" fill="#ffd86b" stroke="#1c1816" stroke-width="4"/><path d="M26,24 L54,50 L36,62 L66,86 L46,104 M102,22 L76,48 L92,60 L66,88" fill="none" stroke="#1c1816" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><path d="M26,24 L54,50 L36,62 L66,86 L46,104 M102,22 L76,48 L92,60 L66,88" fill="none" stroke="#ffe478" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`),

  // 3. 斩浪断海刀：鎏金阔背斩浪巨刀一刀劈开左右怒海狂涛
  gf_saber_tide: mkSvg(`<path d="M12,98 C14,66 30,48 48,58 L44,106 L12,106 Z" fill="#1e72a8" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/><path d="M116,98 C114,66 98,48 80,58 L84,106 L116,106 Z" fill="#1e72a8" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/><path d="M22,68 C30,56 40,56 46,66 M106,68 C98,56 88,56 82,66" fill="none" stroke="#b8f8ff" stroke-width="4" stroke-linecap="round"/><polygon points="64,10 80,32 73,106 55,106 48,32" fill="#f2c456" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/><line x1="64" y1="16" x2="64" y2="104" stroke="#72fff2" stroke-width="6" stroke-linecap="round"/><line x1="64" y1="18" x2="64" y2="100" stroke="#fff5e6" stroke-width="2.5" stroke-linecap="round"/>`),

  // 4. 九剑诛仙引：鎏金九宫天罡剑阵盘 + 九柄飞剑齐指阵心
  gf_gourd_nine: mkSvg(`<rect x="22" y="22" width="84" height="84" rx="10" fill="#261e18" stroke="#1c1816" stroke-width="7"/><rect x="28" y="28" width="72" height="72" rx="6" fill="none" stroke="#e0b34a" stroke-width="4"/><line x1="52" y1="28" x2="52" y2="100" stroke="#e0b34a" stroke-width="3"/><line x1="76" y1="28" x2="76" y2="100" stroke="#e0b34a" stroke-width="3"/><line x1="28" y1="52" x2="100" y2="52" stroke="#e0b34a" stroke-width="3"/><line x1="28" y1="76" x2="100" y2="76" stroke="#e0b34a" stroke-width="3"/><polygon points="64,10 72,34 64,46 56,34" fill="#ffe680" stroke="#1c1816" stroke-width="4"/><polygon points="64,118 72,94 64,82 56,94" fill="#ffe680" stroke="#1c1816" stroke-width="4"/><polygon points="10,64 34,56 46,64 34,72" fill="#7ef6ff" stroke="#1c1816" stroke-width="4"/><polygon points="118,64 94,56 82,64 94,72" fill="#7ef6ff" stroke="#1c1816" stroke-width="4"/><circle cx="64" cy="64" r="11" fill="#fff5e6" stroke="#1c1816" stroke-width="4"/>`),

  // 5. 沧溟覆海诀：遮天蔽日的多重卷浪海啸巨墙与白玉浪爪
  gf_mage_tide: mkSvg(`<path d="M14,106 L14,56 C18,24 56,12 88,26 C70,30 58,44 62,58 C78,44 104,46 114,66 L114,106 Z" fill="#1b6cb0" stroke="#1c1816" stroke-width="7" stroke-linejoin="round"/><path d="M24,62 C30,36 58,24 82,30 C64,38 54,54 58,68" fill="none" stroke="#6ee6ff" stroke-width="7" stroke-linecap="round"/><path d="M30,44 C44,26 68,20 88,26" fill="none" stroke="#fff5e6" stroke-width="5" stroke-linecap="round"/><circle cx="88" cy="26" r="6" fill="#fff5e6"/><circle cx="104" cy="54" r="5" fill="#fff5e6"/><path d="M18,96 Q46,82 74,96 T110,92" fill="none" stroke="#aef6ff" stroke-width="5" stroke-linecap="round"/>`),

  // 6. 四象护身阵：玄武龟甲核心 + 青龙白虎朱雀玄武四象灵印护罩
  gf_mage_turtle: mkSvg(`<circle cx="64" cy="64" r="48" fill="#143638" stroke="#1c1816" stroke-width="7"/><circle cx="64" cy="64" r="40" fill="none" stroke="#62ecc8" stroke-width="4" stroke-dasharray="14 7"/><polygon points="64,32 90,48 90,80 64,96 38,80 38,48" fill="#257a74" stroke="#e0b34a" stroke-width="5" stroke-linejoin="round"/><polygon points="64,44 78,53 78,75 64,84 50,75 50,53" fill="#6ef4dc"/><circle cx="64" cy="18" r="7" fill="#74d8ff" stroke="#1c1816" stroke-width="3"/><circle cx="110" cy="64" r="7" fill="#62f2a8" stroke="#1c1816" stroke-width="3"/><circle cx="64" cy="110" r="7" fill="#ff9642" stroke="#1c1816" stroke-width="3"/><circle cx="18" cy="64" r="7" fill="#fff5e6" stroke="#1c1816" stroke-width="3"/>`),

  // 7. 怒海翻江拳：赤金武道重拳轰海 + 左右翻江蛟浪与回春灵露
  gf_body_wave: mkSvg(`<path d="M12,96 C14,66 34,58 48,78 M116,96 C114,66 94,58 80,78" fill="none" stroke="#1c1816" stroke-width="15" stroke-linecap="round"/><path d="M12,96 C14,66 34,58 48,78 M116,96 C114,66 94,58 80,78" fill="none" stroke="#4ad4ff" stroke-width="8" stroke-linecap="round"/><rect x="38" y="20" width="52" height="46" rx="12" fill="#f09848" stroke="#1c1816" stroke-width="7"/><rect x="46" y="26" width="36" height="12" rx="4" fill="#fff5e6"/><line x1="52" y1="44" x2="52" y2="64" stroke="#1c1816" stroke-width="5"/><line x1="64" y1="44" x2="64" y2="64" stroke="#1c1816" stroke-width="5"/><line x1="76" y1="44" x2="76" y2="64" stroke="#1c1816" stroke-width="5"/><path d="M22,106 Q64,86 106,106" fill="none" stroke="#b8f8ff" stroke-width="6" stroke-linecap="round"/>`),

  // 8. 萤火流光诀：朱漆鎏金因果竹签 + 环绕追星翠金萤火流光
  gf_misc_star: mkSvg(`<g transform="rotate(-28 64 64)"><rect x="52" y="16" width="24" height="92" rx="5" fill="#d8a24a" stroke="#1c1816" stroke-width="6"/><rect x="52" y="16" width="24" height="22" rx="4" fill="#c83228" stroke="#1c1816" stroke-width="5"/><line x1="64" y1="46" x2="64" y2="94" stroke="#1c1816" stroke-width="5" stroke-linecap="round"/></g><path d="M22,88 C32,42 82,22 106,48" fill="none" stroke="#b8ff6a" stroke-width="5" stroke-dasharray="10 6" stroke-linecap="round"/><circle cx="24" cy="84" r="8" fill="#c8ff68" stroke="#1c1816" stroke-width="4"/><circle cx="96" cy="36" r="10" fill="#ffe874" stroke="#1c1816" stroke-width="4"/><circle cx="102" cy="78" r="7" fill="#7affb2" stroke="#1c1816" stroke-width="3"/><circle cx="96" cy="36" r="4" fill="#fff5e6"/>`)
};

function art(id, n, lb, school, req, mp, cd, d, src, color) {
  return { n, lb, school, ...req, mp, cd, tier: 3, d, src, ic: SEA_ICONS[id] || glyph(lb[0], color, 2) };
}

export const SEA_ARTS = {
  gf_sword_tide:    art("gf_sword_tide",    "碧海潮生剑", "潮剑", "sword", { reqWeapon: "sword" }, 20, 5.2, "三浪递进，第三浪增伤45%并击退。", "蓬莱听潮崖与云裳切磋或并肩守礁", "#5ae3ff"),
  gf_sword_thunder: art("gf_sword_thunder", "紫霄剑雷",   "剑雷", "sword", { reqWeapon: "sword" }, 34, 9.8, "贯空雷剑破甲，焦土剑痕持续放电。", "金丹兼修青云御剑术和五雷正法，听潮崖论剑获胜", "#ae91ff"),
  gf_saber_tide:    art("gf_saber_tide",    "斩浪断海刀", "断海", "saber", { reqWeapon: "saber" }, 24, 6.4, "霸体蓄势，刀罡无视防御，重创护盾和精英。", "守诺护送无涯古剑匣，协助季小满", "#eac157"),
  gf_gourd_nine:    art("gf_gourd_nine",    "九剑诛仙引", "九剑", "gourd", { reqWeapon: "gourd" }, 32, 9.6, "九宫剑阵绞杀两息半，收阵齐爆。", "听潮崖献酒两壶，与陆醉翁对饮", "#ffd783"),
  gf_mage_tide:     art("gf_mage_tide",     "沧溟覆海诀", "覆海", "mage",  { reqWeapon: "mage" },  28, 7.6, "九米海啸裹挟敌人，附加深寒迟缓与潮湿易伤。", "法修真解，持杖或拂尘于东礁问道", "#7acaff"),
  gf_mage_turtle:   art("gf_mage_turtle",   "四象护身阵", "四象", "mage",  { genericTag: "通用灵阵" }, 22, 10.5, "五息半内阵中减伤38%，将所受伤害化为三次震波。", "直钩钓叟沙滩授阵", "#61d6ba"),
  gf_body_wave:     art("gf_body_wave",     "怒海翻江拳", "翻江", "body",  { reqArtOrWeapon: "body", genericTag: "通用拳法" }, 24, 6.8, "三记重拳，每拳命中回复最大气血的5%。", "在望潮镇东岸怒潮礁硬抗九重惊涛", "#f49a58"),
  gf_misc_star:     art("gf_misc_star",     "萤火流光诀", "流光", "any",   { genericTag: "通用奇门" }, 16, 5.6, "五至七点萤火追踪敌首，五秒内对其暴击率+15%。", "东海惊雷夜，阿萤相赠", "#b5ec77")
};

/* ---------- 第三章八大金丹功法专属 3D 视觉构造辅助 ---------- */

/** 《萤火流光诀》命中敌首后悬顶旋转的 3D【因果竹签萤火印】 */
function spawnKarmicSlipMark(G, foe) {
  if (!foe || foe._slipFxOn) return;
  foe._slipFxOn = true;
  const grp = new THREE.Group();
  const slip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.46, 0.04), glowMat(0xffe074, 0.92));
  const tip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.045), glowMat(0xff4238, 0.95));
  tip.position.y = 0.19;
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.34, 16), glowMat(0xb8ff6a, 0.78));
  halo.rotation.x = Math.PI / 2;
  const flies = [];
  for (let i = 0; i < 3; i++) {
    const fl = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), glowMat(i === 0 ? 0xffe878 : 0x9eff72, 0.95));
    grp.add(fl);
    flies.push(fl);
  }
  grp.add(slip, tip, halo);
  markFxTree(grp);
  G.fx.spawnMesh(grp, {
    life: 5.0, disposeGeo: true,
    update: (_, k) => {
      if (!live(foe) || !(foe.weakT > 0)) {
        grp.visible = false;
        foe._slipFxOn = false;
        return;
      }
      const gy = G.groundH(foe.x, foe.z);
      grp.position.set(foe.x, gy + (foe.d.boss ? 2.65 : 2.05) + Math.sin(k * 18) * 0.08, foe.z);
      slip.rotation.y = tip.rotation.y = k * 14;
      halo.rotation.z = -k * 10;
      for (let i = 0; i < 3; i++) {
        const a = k * 20 + (i * Math.PI * 2) / 3;
        flies[i].position.set(Math.cos(a) * 0.38, Math.sin(a * 1.5) * 0.12, Math.sin(a) * 0.38);
      }
      if (k >= 0.96) foe._slipFxOn = false;
    }
  });
}

export function createSeaArts(G, { dealHit, breakWind, nearestFoe }) {
  const { P, fx } = G;
  let turtle = null, armor = 0;
  function execute(id, { mul, lv }, target) {
    const yaw = P.face, origin = point(P), c = target ? point(target) : point(P, 3);
    const dx = Math.sin(yaw), dz = Math.cos(yaw), y = (b) => G.groundH(b.x, b.z);
    const hit = (f, power, kb = 1, crit = 0, options) => dealHit(f, power * mul, dx, dz, kb, true, crit, options);
    function wave(length, color, scale) {
      fx.projectile({ kind: "crescent", x: P.x, y: P.y + 0.85, z: P.z, dx, dz, scale, color, speed: 16, life: length / 16 });
    }
    P.castT = 0.5; P.combat = 4; G.sfx.cast();

    switch (id) {
      case "gf_sword_tide":
        // 《碧海潮生剑》：三叠渐高 3D 浪涛剑墙推进 + 第三浪怒潮龙沫轰击
        fx.runeCircle(origin.x, y(origin), origin.z, 2.5, 0.7, { palette: "ice", texUrl: VFX_ASSETS.oceanRune.url, rotSpeed: 2.6 });
        repeat(G, 3, 0.22, (i) => {
          const length = 4 + i * 2, width = 1.5 + i * 0.6;
          wave(length, 0x6be8ff, width);
          fx.slashArc(P.x, P.y, P.z, yaw, { palette: "ice", radius: width, dir: i % 2 ? -1 : 1 });
          // 叠加 Blender 3D 推进浪涛剑脊
          const wMesh = makeV080FxMesh("tsunamiWaveWall", { opacity: 0.72 + i * 0.08, additive: true, tint: i === 2 ? 0xb8fbff : 0x58dcff });
          const sc = 0.48 + i * 0.24;
          wMesh.scale.set(sc * 1.15, sc * 0.85, sc);
          wMesh.rotation.y = yaw;
          const sx = P.x, sz = P.z, sy = y(P);
          fx.spawnMesh(wMesh, {
            life: length / 16,
            update: (_, k) => {
              const d = k * length;
              wMesh.position.set(sx + dx * d, sy + 0.05, sz + dz * d);
              if (k > 0.72) wMesh.material.opacity = (0.72 + i * 0.08) * (1 - k) / 0.28;
            }
          });
          if (i === 2) {
            const end = point(origin, 5.5, yaw);
            fx.flipbook(end.x, y(end) + 1.15, end.z, { texUrl: VFX_ASSETS.tideBurst.url, size: 3.8, life: 0.62, palette: "ice", preserveColor: true });
          }
          for (const f of strip(G, origin, yaw, length, width)) {
            f.wet = 5; hit(f, 1.35 * (i === 2 ? 1.45 : 1), i === 2 ? 8 : 0.5);
          }
        });
        break;

      case "gf_sword_thunder": {
        // 《紫霄剑雷》：立体紫金雷龙盘剑贯空突进 + 十米紫金焦土放电雷痕裂谷
        fx.spiralThrust(P.x, P.y + 1, P.z, yaw, { palette: "thunder", length: 10 });
        const dragon = makeV080FxMesh("azureDragonPhantom", { opacity: 0.95, additive: true, tint: 0xdab6ff });
        dragon.scale.setScalar(1.45);
        const oy = y(origin);
        fx.spawnMesh(dragon, {
          life: 0.58,
          update: (_, k) => {
            const d = k * 10, sp = k * Math.PI * 4;
            dragon.position.set(
              origin.x + dx * d + Math.cos(yaw) * Math.cos(sp) * 0.38,
              oy + 0.95 + Math.sin(sp) * 0.32,
              origin.z + dz * d - Math.sin(yaw) * Math.cos(sp) * 0.38
            );
            dragon.rotation.set(0, yaw, sp * 0.35);
            if (k > 0.7) dragon.material.opacity = 0.95 * (1 - k) / 0.3;
          }
        });
        // 地面十米立体紫金雷剑裂痕带（持续 3 秒放电）
        const scarGrp = new THREE.Group();
        scarGrp.position.set(origin.x + dx * 5, oy + 0.06, origin.z + dz * 5);
        scarGrp.rotation.y = yaw;
        const scarCore = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 9.8), glowMat(0xffe684, 0.9));
        const scarOuter = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.03, 10.1), glowMat(0x9b5eff, 0.52));
        scarGrp.add(scarOuter, scarCore);
        for (let s = -2; s <= 2; s++) {
          const arcBolt = new THREE.Mesh(
            createLightningBoltGeo({ height: 2.1, segments: 6, jitter: 0.35, widthTop: 0.16, widthBottom: 0.12, branches: 2 }),
            createLightningMat({ palette: "thunder", fps: 16, boost: 1.15 })
          );
          arcBolt.position.set(0, 0, s * 2.0);
          scarGrp.add(arcBolt);
        }
        markFxTree(scarGrp);
        fx.spawnMesh(scarGrp, {
          life: 3.1, disposeGeo: true,
          update: (_, k) => {
            const pulse = 0.75 + Math.sin(k * 38) * 0.25;
            const fade = k > 0.82 ? (1 - k) / 0.18 : 1;
            scarCore.material.opacity = 0.9 * pulse * fade;
            scarOuter.material.opacity = 0.52 * fade;
          }
        });
        for (let n = 1; n <= 5; n++) {
          const b = point(origin, n * 2, yaw);
          fx.thunderStrike(b.x, y(b), b.z, 1.45);
          fx.runeCircle(b.x, y(b) + 0.09, b.z, 1.25, 3, { palette: "thunder", texUrl: VFX_ASSETS.thunderRune.url });
        }
        repeat(G, 7, 0.45, (i) => {
          for (const f of strip(G, origin, yaw, 10, 1.5)) {
            f.brk = 5; f.shock = 4;
            if (!i) breakWind(f);
            fx.sparkle(f.x, y(f) + 0.6, f.z, 0xb28aff, 6);
            hit(f, i ? 0.42 : 3.65, 1, 0.4);
          }
        });
        break;
      }

      case "gf_saber_tide":
        // 《斩浪断海刀》：金碧海纹聚气 + 一刀分海（左右两侧立体海浪墙向两翼劈开！）
        armor = 0.82; P.castT = 0.78;
        fx.shieldDome(P.x, P.y, P.z, 1.6, 0.55, { palette: "gold" });
        fx.runeCircle(P.x, y(P), P.z, 2.4, 0.6, { palette: "gold", texUrl: VFX_ASSETS.oceanRune.url, rotSpeed: 3.8 });
        fx.schedule(0.46, () => {
          wave(10, 0xfdeb9b, 2.2);
          fx.moltenSlash(origin.x, y(origin), origin.z, yaw, { length: 10, color: 0x65f5ec });
          const oy = y(origin);
          for (const side of [-1, 1]) {
            const partWave = makeV080FxMesh("tsunamiWaveWall", { opacity: 0.86, additive: true, tint: 0x76f8ff });
            partWave.scale.set(0.95, 0.95, 1.2);
            partWave.rotation.y = yaw + side * 0.48;
            fx.spawnMesh(partWave, {
              life: 0.54,
              update: (_, k) => {
                const fwd = 1.2 + k * 7.8, lat = side * (0.45 + k * 2.1);
                partWave.position.set(origin.x + dx * fwd + dz * lat, oy + 0.05, origin.z + dz * fwd - dx * lat);
                if (k > 0.65) partWave.material.opacity = 0.86 * (1 - k) / 0.35;
              }
            });
          }
          const mid = point(origin, 4.2, yaw);
          fx.flipbook(mid.x, y(mid) + 1.4, mid.z, { texUrl: VFX_ASSETS.tideBurst.url, size: 4.4, life: 0.68, palette: "ice", preserveColor: true });
          fx.flashLight(mid.x, y(mid) + 1.8, mid.z, 0xfff0a0, 7.5, 12, 0.38);
          for (const f of strip(G, origin, yaw, 10, 2.3)) {
            const extra = f.shield > 0 || f.d.boss || f.d.elite;
            f.shield = 0; breakWind(f, "断海", 1); hit(f, extra ? 5.6 : 3.7, 7, 0, { pierce: true });
          }
        });
        break;

      case "gf_gourd_nine": {
        // 《九剑诛仙引》：高空展开立体鎏金九宫天罡剑阵盘（3×3 悬浮仙剑依次坠击 + 终式剑莲齐爆）
        const cy = y(c);
        fx.runeCircle(c.x, cy + 0.1, c.z, 3.8, 2.55, { palette: "gold", texUrl: VFX_ASSETS.oceanRune.url, rotSpeed: 1.5 });
        const skyMat = new THREE.Group();
        skyMat.position.set(c.x, cy + 3.65, c.z);
        const outerRing = new THREE.Mesh(new THREE.RingGeometry(2.85, 3.2, 32), glowMat(0xffe078, 0.82));
        outerRing.rotation.x = -Math.PI / 2;
        skyMat.add(outerRing);
        // 九宫格金线
        for (const off of [-0.95, 0.95]) {
          const barX = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.03, 0.06), glowMat(0xffd86e, 0.72));
          barX.position.z = off;
          const barZ = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 5.2), glowMat(0xffd86e, 0.72));
          barZ.position.x = off;
          skyMat.add(barX, barZ);
        }
        const hoverSwords = [];
        for (let i = 0; i < 9; i++) {
          const sx = (i % 3 - 1) * 1.9, sz = (Math.floor(i / 3) - 1) * 1.9;
          const sw = new THREE.Mesh(getSwordBladeGeo(), glowMat(i % 2 ? 0xffe680 : 0x7ef8ff, 0.95));
          sw.userData.sharedGeo = true;
          sw.scale.set(1.35, 1.35, 1.95);
          sw.rotation.x = Math.PI / 2;
          sw.position.set(sx, 0.35, sz);
          skyMat.add(sw);
          hoverSwords.push(sw);
        }
        markFxTree(skyMat);
        fx.spawnMesh(skyMat, {
          life: 2.55, disposeGeo: true,
          update: (_, k) => {
            outerRing.rotation.z = k * 4.5;
            if (k > 0.88) {
              const fade = (1 - k) / 0.12;
              outerRing.material.opacity = 0.82 * fade;
            }
          }
        });

        repeat(G, 9, 0.24, (i) => {
          if (hoverSwords[i]) hoverSwords[i].visible = false;
          const x = c.x + (i % 3 - 1) * 1.9, z = c.z + (Math.floor(i / 3) - 1) * 1.9;
          fx.pillar(x, cy, z, 0xffdf81, 0.38);
          fx.ring(x, cy + 0.08, z, 0.95, 0xffe47e, 0.28, true);
          const a = Math.atan2(c.x - x, c.z - z);
          fx.projectile({ kind: "gourd_sword", x, y: cy + 3.5, z, dx: Math.sin(a), dz: Math.cos(a), speed: 9, life: 0.42, color: 0xffdc62, gilded: true });
          for (const f of within(G, c, 3.8)) hit(f, 0.52, 0.3);
        });
        fx.schedule(2.5, () => {
          fxSlaySwordLotusBloom(G, c.x, cy, c.z, lv);
          fx.flashLight(c.x, cy + 1.8, c.z, 0xffe27a, 8.0, 12, 0.4);
          for (const f of within(G, c, 4)) { breakWind(f); hit(f, 2.6, 6); }
        });
        break;
      }

      case "gf_mage_tide": {
        // 《沧溟覆海诀》：Blender 3D 巨型海啸浪墙翻卷推进九米 + 海潮浪沫连环炸裂
        wave(9, 0x498cff, 3.25);
        const tsunami = new THREE.Group();
        const oy = y(origin);
        tsunami.position.set(origin.x, oy + 0.04, origin.z);
        tsunami.rotation.y = yaw;
        const mainWall = makeV080FxMesh("tsunamiWaveWall", { opacity: 0.92 });
        mainWall.scale.set(1.48, 1.35, 1.38);
        const foamWall = makeV080FxMesh("tsunamiWaveWall", { opacity: 0.45, additive: true, tint: 0xd8fbff });
        foamWall.scale.set(1.56, 1.42, 1.46);
        foamWall.position.z = 0.16;
        tsunami.add(mainWall, foamWall);
        markFxTree(tsunami);
        fx.spawnMesh(tsunami, {
          life: 0.72,
          update: (_, k) => {
            const d = k * 9.2;
            const nx = origin.x + dx * d, nz = origin.z + dz * d;
            tsunami.position.set(nx, G.groundH(nx, nz) + 0.04, nz);
            const grow = k < 0.18 ? 0.65 + (k / 0.18) * 0.35 : 1.0;
            tsunami.scale.setScalar(grow);
            const fade = k > 0.74 ? (1 - k) / 0.26 : 1;
            mainWall.material.opacity = 0.92 * fade;
            foamWall.material.opacity = 0.45 * fade;
          }
        });
        const hits = new Set();
        repeat(G, 9, 0.075, (i) => {
          const b = point(origin, i + 1, yaw);
          fx.ring(b.x, y(b) + 0.25, b.z, 3, 0x86eaff, 0.27, true);
          if (i % 3 === 2) {
            fx.flipbook(b.x, y(b) + 1.25, b.z, { texUrl: VFX_ASSETS.tideBurst.url, size: 4.0, life: 0.56, palette: "ice", preserveColor: true });
          }
          for (const f of strip(G, origin, yaw, i + 1, 3.25)) {
            if (!hits.has(f)) { hits.add(f); hit(f, 3.8, 0); breakWind(f); }
            f.slowT = f.wet = f.soaked = 5;
            moveTo(f, point(f, 0.85, yaw));
          }
        });
        break;
      }

      case "gf_mage_turtle": {
        // 《四象护身阵》：海月四象大阵盘 + 青龙/朱雀/玄武/白虎四方立体镇阵图腾柱与灵罩
        turtle = { ...origin, t: 5.5, left: 3, mul };
        const oy = y(P);
        fx.runeCircle(P.x, oy + 0.12, P.z, 3.7, 5.5, { palette: "ice", texUrl: VFX_ASSETS.oceanRune.url, rotSpeed: 0.85 });
        const arrayGrp = new THREE.Group();
        arrayGrp.position.set(P.x, oy, P.z);
        const colors = [0x84d8ff, 0xffa943, 0x6de3be, 0xdfefff];
        const totems = [];
        for (let i = 0; i < 4; i++) {
          const ang = (i * Math.PI) / 2;
          const b = point(P, 3, ang);
          fx.pillar(b.x, y(b), b.z, colors[i], 5.5);
          // 四方立体图腾：北玄武龟甲盾 / 东青龙灵影 / 南朱雀火羽冠 / 西白虎庚金剑魄
          let totem;
          if (i === 0) {
            totem = makeV080FxMesh("xuanwuCarapaceShield", { opacity: 0.9 });
            totem.scale.setScalar(0.75);
          } else if (i === 2) {
            totem = makeV080FxMesh("azureDragonPhantom", { opacity: 0.88 });
            totem.scale.setScalar(0.58);
          } else {
            totem = new THREE.Mesh(getSwordBladeGeo(), glowMat(colors[i], 0.92));
            totem.userData.sharedGeo = true;
            totem.scale.set(1.4, 1.4, 2.1);
            totem.rotation.x = -Math.PI / 2;
          }
          totem.position.set(Math.sin(ang) * 3, 1.35, Math.cos(ang) * 3);
          totem.rotation.y = ang + Math.PI;
          arrayGrp.add(totem);
          totems.push(totem);
        }
        const domeMat = createFlowScrollMat({ palette: "ice", scroll: [0.9, -1.2], scale: [3.4, 1.8], fps: 12, pixelGrid: 32, edgeFadeU: 0, edgeFadeV: 0.25, boost: 0.9 });
        const domeWall = new THREE.Mesh(getPillarGeo({ rBottom: 3.65, rTop: 3.35, height: 1.85, bulge: 0.14 }), domeMat);
        domeWall.userData.sharedGeo = true;
        arrayGrp.add(domeWall);
        markFxTree(arrayGrp);
        fx.spawnMesh(arrayGrp, {
          life: 5.5, disposeGeo: true,
          update: (_, k) => {
            domeWall.rotation.y = k * 3.2;
            const fade = k > 0.9 ? (1 - k) / 0.1 : 1;
            totems.forEach((tm, idx) => {
              tm.position.y = 1.35 + Math.sin(k * 18 + idx * 1.57) * 0.16;
              tm.rotation.y += 0.025;
              if (tm.material) tm.material.opacity = 0.9 * fade;
            });
          }
        });
        break;
      }

      case "gf_body_wave":
        // 《怒海翻江拳》：三记翻江旋涡重拳 + 第三拳惊涛冲天 + 命中水灵生机珠回流主角
        repeat(G, 3, 0.24, (i) => {
          moveTo(P, point(P, 0.56, yaw));
          const b = point(P, 1.45, yaw), by = y(b), victims = within(G, b, 2.35 + i * 0.35);
          fxBodySlamImpact(G, b.x, by, b.z, 2.2 + i * 0.4, lv);
          const vMat = createFlowScrollMat({ palette: "ice", scroll: [2.4, -3.8], scale: [3.0, 2.0], fps: 14, pixelGrid: 28, boost: 1.15 });
          const vortex = new THREE.Mesh(getVortexGeo({ rBottom: 0.35, rTop: 1.4 + i * 0.35, height: 1.7 + i * 0.45, twist: Math.PI * 1.6 }), vMat);
          vortex.userData.sharedGeo = true;
          vortex.position.set(b.x, by + 0.05, b.z);
          fx.spawnMesh(vortex, { life: 0.34, update: (_, k) => { vortex.rotation.y = k * 9.5; vortex.scale.setScalar(0.85 + k * 0.35); } });
          if (i === 2) {
            fx.flipbook(b.x, by + 1.25, b.z, { texUrl: VFX_ASSETS.tideBurst.url, size: 4.2, life: 0.65, palette: "ice", preserveColor: true });
          }
          for (const f of victims) hit(f, 1.38 + i * 0.22, i === 2 ? 7 : 0.65);
          if (victims.length) {
            heal(G, P.maxHp * 0.05);
            const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 1), glowMat(0x6effd8, 0.95));
            fx.spawnMesh(orb, {
              life: 0.38, disposeGeo: true,
              update: (_, k) => {
                orb.position.set(THREE.MathUtils.lerp(b.x, P.x, k), by + 0.85 + Math.sin(k * Math.PI) * 0.65, THREE.MathUtils.lerp(b.z, P.z, k));
              }
            });
          }
        });
        break;

      case "gf_misc_star": {
        // 《萤火流光诀》：阿萤奇门竹签散射翠金流光 + 命中敌首悬顶凝聚【因果竹签萤火印】
        fx.runeCircle(P.x, y(P), P.z, 2.0, 0.55, { palette: "wood", texUrl: VFX_ASSETS.oceanRune.url, rotSpeed: -2.4 });
        fx.sparkle(P.x, P.y + 1.0, P.z, 0xc8ff6e, 14);
        const targets = within(G, P, 11).sort((a, b) => Number(!!b.d.boss) - Number(!!a.d.boss) || dist(P, a) - dist(P, b));
        for (let i = 0; i < 4 + lv; i++) {
          const f = targets[i % (targets.length || 1)], a = yaw + (i - 2) * 0.19;
          fx.projectile({
            kind: "starbolt", x: P.x, y: P.y + 1, z: P.z, dx: Math.sin(a), dz: Math.cos(a), speed: 10, life: 1.6, delay: i * 0.065,
            color: 0xc6ff6b, homing: () => (live(f) ? f : nearestFoe(11)),
            hitTest(x, z) {
              const o = live(f) ? f : nearestFoe(11);
              if (!o || Math.hypot(o.x - x, o.z - z) > o.d.r + 0.52) return false;
              o.weakT = 5;
              fx.sparkle(o.x, y(o) + 1, o.z, 0xd1ff74, 8);
              spawnKarmicSlipMark(G, o);
              hit(o, 0.63, 0.45);
              return true;
            }
          });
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
      if (!turtle || dist(P, turtle) > 3.7) return dmg;
      const zone = turtle;
      if (zone.left > 0) {
        zone.left--;
        fx.petKunTide(P.x, P.y, P.z, 3.7);
        // 反震瞬间浮现玄武六棱龟甲震波虚影
        const pulse = makeV080FxMesh("xuanwuCarapaceShield", { opacity: 0.85, additive: true, tint: 0x7ef8ff });
        pulse.position.set(P.x, G.groundH(P.x, P.z) + 1.0, P.z);
        pulse.rotation.y = P.face;
        fx.spawnMesh(pulse, { life: 0.36, update: (_, k) => { pulse.scale.setScalar(0.9 + k * 1.1); pulse.material.opacity = 0.85 * (1 - k); } });
        for (const f of within(G, P, 3.7)) G.damageFoe(f, (P.atk * 0.85 + dmg * 0.38) * zone.mul, false, 0, 0, 0);
      }
      return dmg * 0.62;
    }
  };
}
