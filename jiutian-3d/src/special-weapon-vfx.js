// 六大传世特殊神兵专属高精国风仙侠矢量图标库 + Blender 5.3 & Google Flow 器灵神通 3D 特效模块
// 严格内存安全纪律：所有网格递归设置 LAYER_FX，共享 Blender 几何标记 sharedGeo = true，独占几何随生命周期自动 dispose。
import { THREE, LAYER_FX, glowMat } from "./gfx.js";
import { VFX_ASSETS } from "./fx.js";
import { getV080MeshGeo } from "./special-weapon-meshes.js";
import { getCh4MeshGeo } from "./ch4-meshes.js";
import { getCh5MeshGeo } from "./ch5-meshes.js";
import { getSwordBladeGeo, getPillarGeo, getVortexGeo, getCrescentWaveGeo, createLightningBoltGeo } from "./vfx-meshes.js";
import { createFlowScrollMat, createLightningMat } from "./vfx-shaders.js";

const mkSvg = (b) => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">${b}</svg>`);

/** 递归把整个特效组挂入 LAYER_FX，避免进入角色法线描边通道 */
export function markFxTree(obj) {
  obj.traverse((o) => { o.layers.set(LAYER_FX); o.frustumCulled = false; });
  return obj;
}

/** 创建基于 Blender 5.3 顶点色网格的半透明发光实体 */
export function makeV080FxMesh(name, { opacity = 0.94, additive = false, tint = 0xffffff } = {}) {
  const geo = getV080MeshGeo(name, false);
  geo.userData.sharedGeo = true;
  const mat = new THREE.MeshBasicMaterial({
    color: tint,
    vertexColors: true,
    transparent: true,
    opacity,
    depthWrite: !additive && opacity > 0.85,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: THREE.DoubleSide
  });
  const m = new THREE.Mesh(geo, mat);
  m.userData.sharedGeo = true;
  m.layers.set(LAYER_FX);
  return m;
}

/* ============================================================================
 * 一、六大传世特殊神兵 18 枚高精国风矢量图标（深墨描边 #1c1816 + 流派灵光 + #fff5e6 高光）
 * ============================================================================ */
export const SPECIAL_ICONS = {
  // 1. 凶兵·黑鳞断岳刀（断岳 / 噬血 / 崩岳）
  duanyue_atk: mkSvg(`<path d="M22,102 L40,84" stroke="#1c1816" stroke-width="16" stroke-linecap="round"/><path d="M22,102 L40,84" stroke="#8a2820" stroke-width="8" stroke-linecap="round"/><polygon points="36,80 50,42 108,14 96,56 54,92" fill="#46285c" stroke="#1c1816" stroke-width="7" stroke-linejoin="round"/><polygon points="48,46 60,30 58,46 74,26 72,42 90,22 86,38" fill="#8c4ce0" stroke="#1c1816" stroke-width="4" stroke-linejoin="round"/><path d="M52,86 L92,52 L104,18" fill="none" stroke="#ff7e38" stroke-width="6" stroke-linecap="round"/><path d="M56,82 L90,52" fill="none" stroke="#fff5e6" stroke-width="3" stroke-linecap="round"/><circle cx="38" cy="82" r="9" fill="#e0a83a" stroke="#1c1816" stroke-width="4"/>`),
  duanyue_q:   mkSvg(`<path d="M18,98 C34,54 68,26 112,20 M34,110 C50,68 78,42 114,38 M14,80 C30,42 60,18 98,12" fill="none" stroke="#1c1816" stroke-width="15" stroke-linecap="round"/><path d="M18,98 C34,54 68,26 112,20 M34,110 C50,68 78,42 114,38 M14,80 C30,42 60,18 98,12" fill="none" stroke="#b81e32" stroke-width="8" stroke-linecap="round"/><path d="M24,94 C40,56 70,30 106,22 M40,104 C54,70 80,46 108,40" fill="none" stroke="#ff9452" stroke-width="3.5" stroke-linecap="round"/><circle cx="88" cy="78" r="11" fill="#ff2c48" stroke="#1c1816" stroke-width="5"/><circle cx="85" cy="75" r="4" fill="#fff5e6"/>`),
  duanyue_e:   mkSvg(`<ellipse cx="64" cy="98" rx="48" ry="16" fill="#2a1638" stroke="#1c1816" stroke-width="6"/><polygon points="64,14 82,66 74,102 54,102 46,66" fill="#e04224" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/><polygon points="64,22 74,66 64,96 54,66" fill="#ffcf58"/><polygon points="28,44 44,78 36,102 20,96" fill="#683494" stroke="#1c1816" stroke-width="5" stroke-linejoin="round"/><polygon points="100,44 108,96 92,102 84,78" fill="#683494" stroke="#1c1816" stroke-width="5" stroke-linejoin="round"/><path d="M22,102 L48,92 L64,106 L82,92 L106,102" fill="none" stroke="#fff5e6" stroke-width="4" stroke-linecap="round"/>`),

  // 2. 神兵·青冥幽影剑（青冥 / 鬼步 / 冥狱）
  qingming_atk: mkSvg(`<line x1="20" y1="108" x2="40" y2="88" stroke="#1c1816" stroke-width="14" stroke-linecap="round"/><line x1="20" y1="108" x2="40" y2="88" stroke="#224e48" stroke-width="7" stroke-linecap="round"/><path d="M32,74 Q46,84 54,96" fill="none" stroke="#e0b34a" stroke-width="8" stroke-linecap="round"/><polygon points="42,74 96,20 114,14 108,32 54,86" fill="#36e2c4" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/><line x1="52" y1="76" x2="96" y2="32" stroke="#163836" stroke-width="6" stroke-linecap="round"/><circle cx="74" cy="54" r="5" fill="#fff5e6"/><circle cx="20" cy="108" r="6" fill="#62ffe6" stroke="#1c1816" stroke-width="3"/>`),
  qingming_q:   mkSvg(`<path d="M18,98 C36,92 48,72 58,52 L108,20" fill="none" stroke="#1c1816" stroke-width="16" stroke-linecap="round"/><path d="M18,98 C36,92 48,72 58,52 L108,20" fill="none" stroke="#3ce8ca" stroke-width="8" stroke-linecap="round"/><path d="M68,18 L106,56 M106,18 L68,56" stroke="#1c1816" stroke-width="12" stroke-linecap="round"/><path d="M68,18 L106,56 M106,18 L68,56" stroke="#b8fff0" stroke-width="5" stroke-linecap="round"/><circle cx="32" cy="84" r="12" fill="#1e5650" stroke="#4ef6d8" stroke-width="4" opacity=".85"/>`),
  qingming_e:   mkSvg(`<ellipse cx="64" cy="98" rx="46" ry="15" fill="#123432" stroke="#1c1816" stroke-width="6"/><ellipse cx="64" cy="98" rx="36" ry="10" fill="none" stroke="#4ef6d8" stroke-width="4" stroke-dasharray="10 6"/><polygon points="36,24 48,48 44,94 28,94 24,48" fill="#2cc4aa" stroke="#1c1816" stroke-width="5"/><polygon points="92,24 104,48 100,94 84,94 80,48" fill="#2cc4aa" stroke="#1c1816" stroke-width="5"/><path d="M26,42 L102,84 M102,42 L26,84" stroke="#1c1816" stroke-width="11" stroke-linecap="round"/><path d="M26,42 L102,84 M102,42 L26,84" stroke="#d8fff6" stroke-width="5" stroke-linecap="round"/>`),

  // 3. 仙兵·碧海潮生剑（潮生 / 剑涡 / 海月）
  bihai_atk: mkSvg(`<path d="M20,96 C44,106 84,88 102,52 C84,72 54,80 28,74 Z" fill="#38b8f2" stroke="#1c1816" stroke-width="5" stroke-linejoin="round"/><line x1="22" y1="106" x2="42" y2="86" stroke="#1c1816" stroke-width="13" stroke-linecap="round"/><line x1="22" y1="106" x2="42" y2="86" stroke="#1d78b5" stroke-width="6" stroke-linecap="round"/><polygon points="40,76 106,14 114,22 52,88" fill="#9ef0ff" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/><line x1="48" y1="80" x2="108" y2="20" stroke="#fff5e6" stroke-width="4" stroke-linecap="round"/><path d="M30,68 C42,72 56,86 60,98" fill="none" stroke="#e8f8ff" stroke-width="8" stroke-linecap="round"/>`),
  bihai_q:   mkSvg(`<circle cx="64" cy="66" r="44" fill="#164e7c" stroke="#1c1816" stroke-width="6"/><path d="M64,26 A38,38 0 1,1 28,74 A26,26 0 1,0 64,40 A14,14 0 1,1 50,66" fill="none" stroke="#76ecff" stroke-width="8" stroke-linecap="round"/><path d="M64,30 A34,34 0 1,1 34,74" fill="none" stroke="#fff5e6" stroke-width="3.5" stroke-linecap="round"/><polygon points="64,14 72,56 64,108 56,56" fill="#e8fbff" stroke="#1c1816" stroke-width="5" stroke-linejoin="round"/>`),
  bihai_e:   mkSvg(`<circle cx="64" cy="40" r="24" fill="#fff6d6" stroke="#1c1816" stroke-width="6"/><circle cx="64" cy="40" r="17" fill="#ffffff"/><path d="M14,94 Q38,78 64,94 T114,94 L114,112 L14,112 Z" fill="#269ce0" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/><path d="M22,96 Q42,84 64,96 T106,96" fill="none" stroke="#b8f6ff" stroke-width="4" stroke-linecap="round"/><line x1="34" y1="54" x2="34" y2="86" stroke="#9ef2ff" stroke-width="5" stroke-linecap="round"/><line x1="64" y1="68" x2="64" y2="96" stroke="#fff5e6" stroke-width="5" stroke-linecap="round"/><line x1="94" y1="54" x2="94" y2="86" stroke="#9ef2ff" stroke-width="5" stroke-linecap="round"/>`),

  // 4. 奇兵·无涯三十六剑匣（剑匣 / 锁龙 / 归墟）
  wuya_atk: mkSvg(`<rect x="38" y="34" width="52" height="78" rx="6" fill="#4e3d30" stroke="#1c1816" stroke-width="7"/><line x1="38" y1="54" x2="90" y2="54" stroke="#e0b34a" stroke-width="6"/><line x1="38" y1="92" x2="90" y2="92" stroke="#e0b34a" stroke-width="6"/><circle cx="64" cy="73" r="11" fill="#72f2ff" stroke="#1c1816" stroke-width="4"/><polygon points="64,10 71,34 57,34" fill="#ffe484" stroke="#1c1816" stroke-width="4"/><polygon points="44,16 53,34 41,34" fill="#7cf6ff" stroke="#1c1816" stroke-width="4"/><polygon points="84,16 87,34 75,34" fill="#7cf6ff" stroke="#1c1816" stroke-width="4"/><polygon points="20,42 36,56 32,64" fill="#ffe484" stroke="#1c1816" stroke-width="3"/><polygon points="108,42 96,64 92,56" fill="#ffe484" stroke="#1c1816" stroke-width="3"/>`),
  wuya_q:   mkSvg(`<polygon points="64,18 104,42 104,86 64,110 24,86 24,42" fill="#1d2c36" stroke="#1c1816" stroke-width="7" stroke-linejoin="round"/><polygon points="64,22 100,44 100,84 64,106 28,84 28,44" fill="none" stroke="#ffae38" stroke-width="4" stroke-dasharray="10 5"/><line x1="28" y1="44" x2="100" y2="84" stroke="#76f4ff" stroke-width="4"/><line x1="100" y1="44" x2="28" y2="84" stroke="#76f4ff" stroke-width="4"/><line x1="64" y1="22" x2="64" y2="106" stroke="#ffe484" stroke-width="4"/><circle cx="64" cy="64" r="10" fill="#fff5e6" stroke="#1c1816" stroke-width="4"/>`),
  wuya_e:   mkSvg(`<ellipse cx="64" cy="104" rx="46" ry="12" fill="#2c241e" stroke="#1c1816" stroke-width="6"/><rect x="58" y="10" width="12" height="22" fill="#544032" stroke="#1c1816" stroke-width="5"/><rect x="34" y="28" width="60" height="12" rx="4" fill="#e8b84b" stroke="#1c1816" stroke-width="5"/><polygon points="48,40 80,40 72,96 64,112 56,96" fill="#d8a63c" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/><line x1="64" y1="44" x2="64" y2="102" stroke="#7ef8ff" stroke-width="6" stroke-linecap="round"/><line x1="22" y1="54" x2="40" y2="86" stroke="#ffe484" stroke-width="5" stroke-linecap="round"/><line x1="106" y1="54" x2="88" y2="86" stroke="#ffe484" stroke-width="5" stroke-linecap="round"/>`),

  // 5. 奇兵·沧溟龙魂杖（龙杖 / 蛟缚 / 龙怒）
  longhun_atk: mkSvg(`<line x1="26" y1="110" x2="68" y2="56" stroke="#1c1816" stroke-width="15" stroke-linecap="round"/><line x1="26" y1="110" x2="68" y2="56" stroke="#1e5262" stroke-width="8" stroke-linecap="round"/><path d="M58,58 C46,36 62,14 86,18" fill="none" stroke="#1c1816" stroke-width="13" stroke-linecap="round"/><path d="M58,58 C46,36 62,14 86,18" fill="none" stroke="#e44c40" stroke-width="7" stroke-linecap="round"/><path d="M72,64 C94,72 114,54 106,30" fill="none" stroke="#1c1816" stroke-width="13" stroke-linecap="round"/><path d="M72,64 C94,72 114,54 106,30" fill="none" stroke="#48f0dc" stroke-width="7" stroke-linecap="round"/><circle cx="82" cy="40" r="15" fill="#7af4ff" stroke="#1c1816" stroke-width="5"/><circle cx="78" cy="36" r="6" fill="#fff5e6"/>`),
  longhun_q:   mkSvg(`<circle cx="64" cy="64" r="34" fill="#18547a" stroke="#1c1816" stroke-width="6"/><path d="M22,82 C20,42 58,16 96,30 C114,44 104,88 68,104 C40,112 28,92 44,74" fill="none" stroke="#1c1816" stroke-width="15" stroke-linecap="round"/><path d="M22,82 C20,42 58,16 96,30 C114,44 104,88 68,104 C40,112 28,92 44,74" fill="none" stroke="#56e8ff" stroke-width="8" stroke-linecap="round"/><circle cx="96" cy="30" r="9" fill="#ffe27a" stroke="#1c1816" stroke-width="4"/><circle cx="56" cy="54" r="8" fill="#fff5e6" opacity=".85"/>`),
  longhun_e:   mkSvg(`<polygon points="26,24 58,16 74,32 108,22 92,52 106,72 68,78 48,108 42,76 18,64 38,46" fill="#2c92e6" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/><path d="M72,14 L56,52 L78,52 L50,112" fill="none" stroke="#1c1816" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><path d="M72,14 L56,52 L78,52 L50,112" fill="none" stroke="#ffe878" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="52" cy="36" r="6" fill="#fff5e6"/>`),

  // 6. 奇兵·镇海玄武拳铠（镇海 / 覆海 / 千钧）
  zhenhai_atk: mkSvg(`<rect x="28" y="28" width="72" height="66" rx="16" fill="#1e4e5c" stroke="#1c1816" stroke-width="7"/><polygon points="64,36 86,48 86,74 64,86 42,74 42,48" fill="#2e829c" stroke="#e0b34a" stroke-width="5" stroke-linejoin="round"/><rect x="24" y="22" width="80" height="14" rx="5" fill="#e0b34a" stroke="#1c1816" stroke-width="5"/><circle cx="52" cy="60" r="5" fill="#7af8ff"/><circle cx="76" cy="60" r="5" fill="#7af8ff"/><path d="M22,106 Q64,90 106,106" fill="none" stroke="#7af8ff" stroke-width="7" stroke-linecap="round"/>`),
  zhenhai_q:   mkSvg(`<polygon points="48,18 96,34 110,64 96,94 48,110 28,64" fill="#1d5264" stroke="#1c1816" stroke-width="7" stroke-linejoin="round"/><polygon points="56,30 88,42 98,64 88,86 56,98 42,64" fill="#38a6c8" stroke="#e0b34a" stroke-width="4" stroke-linejoin="round"/><path d="M12,44 L36,44 M8,64 L32,64 M12,84 L36,84" stroke="#fff5e6" stroke-width="6" stroke-linecap="round"/><path d="M92,22 C112,44 112,84 92,106" fill="none" stroke="#88f8ff" stroke-width="6" stroke-linecap="round"/>`),
  zhenhai_e:   mkSvg(`<ellipse cx="64" cy="102" rx="48" ry="14" fill="#164668" stroke="#1c1816" stroke-width="6"/><rect x="46" y="14" width="36" height="86" rx="8" fill="#38b6ec" stroke="#1c1816" stroke-width="6"/><rect x="56" y="18" width="14" height="78" rx="4" fill="#d8fbff"/><path d="M22,94 C26,68 38,62 46,78 M106,94 C102,68 90,62 82,78" fill="none" stroke="#1c1816" stroke-width="11" stroke-linecap="round"/><path d="M22,94 C26,68 38,62 46,78 M106,94 C102,68 90,62 82,78" fill="none" stroke="#8cf8ff" stroke-width="5" stroke-linecap="round"/>`),

  // 7. 仙兵·破军庚金剑（破军 / 冲阵 / 杀阵）
  pojun_atk: mkSvg(`<line x1="18" y1="110" x2="36" y2="92" stroke="#1c1816" stroke-width="15" stroke-linecap="round"/><line x1="18" y1="110" x2="36" y2="92" stroke="#363d4f" stroke-width="8" stroke-linecap="round"/><polygon points="26,76 48,70 58,80 52,102" fill="#f4c44e" stroke="#1c1816" stroke-width="5" stroke-linejoin="round"/><polygon points="44,72 86,26 114,14 102,42 56,84" fill="#f2f6ff" stroke="#1c1816" stroke-width="6.5" stroke-linejoin="round"/><line x1="50" y1="78" x2="104" y2="24" stroke="#ffd86e" stroke-width="5" stroke-linecap="round"/>`),
  pojun_q:   mkSvg(`<polygon points="114,14 58,36 70,58 92,70" fill="#fff4b8" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/><polygon points="114,14 36,68 60,92" fill="#f2f6ff" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/><path d="M14,88 L56,46 M26,110 L74,62 M12,114 L46,80" stroke="#ffd563" stroke-width="7" stroke-linecap="round"/>`),
  pojun_e:   mkSvg(`<ellipse cx="64" cy="98" rx="46" ry="14" fill="#3a2f1d" stroke="#1c1816" stroke-width="6"/><polygon points="64,12 73,32 69,94 64,106 59,94 55,32" fill="#fff4c4" stroke="#1c1816" stroke-width="5.5"/><polygon points="32,26 40,42 37,92 32,102 27,92 24,42" fill="#eef4ff" stroke="#1c1816" stroke-width="5"/><polygon points="96,26 104,42 101,92 96,102 91,92 88,42" fill="#eef4ff" stroke="#1c1816" stroke-width="5"/><path d="M20,46 L108,82 M108,46 L20,82" stroke="#ffd563" stroke-width="5" stroke-linecap="round"/>`),

  // 8. 英魂·守门破阵枪（破阵 / 铁血 / 镇城）
  shoumen_atk: mkSvg(`<line x1="16" y1="112" x2="78" y2="50" stroke="#1c1816" stroke-width="15" stroke-linecap="round"/><line x1="16" y1="112" x2="78" y2="50" stroke="#5a3326" stroke-width="8" stroke-linecap="round"/><path d="M74,54 C58,52 46,62 42,76 C56,74 68,66 78,56 Z" fill="#e03428" stroke="#1c1816" stroke-width="4.5"/><polygon points="74,46 114,14 82,54" fill="#eef4fa" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/><circle cx="76" cy="52" r="8" fill="#f0c254" stroke="#1c1816" stroke-width="4"/>`),
  shoumen_q:   mkSvg(`<path d="M16,112 L84,44" stroke="#6e2820" stroke-width="11" stroke-linecap="round"/><polygon points="116,12 68,38 90,60" fill="#fff2d6" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/><path d="M46,34 A42,42 0 0,1 94,82" fill="none" stroke="#ff5e3a" stroke-width="8" stroke-linecap="round"/><path d="M30,50 A46,46 0 0,1 78,98" fill="none" stroke="#ffc45c" stroke-width="5" stroke-linecap="round"/>`),
  shoumen_e:   mkSvg(`<ellipse cx="44" cy="106" rx="28" ry="10" fill="#3d3530" stroke="#1c1816" stroke-width="5"/><line x1="36" y1="14" x2="36" y2="108" stroke="#f0c254" stroke-width="9" stroke-linecap="round"/><polygon points="36,8 44,24 28,24" fill="#eef4fa" stroke="#1c1816" stroke-width="4"/><polygon points="40,26 110,32 96,54 112,76 40,72" fill="#c92a22" stroke="#1c1816" stroke-width="6" stroke-linejoin="round"/><circle cx="72" cy="50" r="11" fill="#ffe27a" stroke="#1c1816" stroke-width="4"/>`),

  // 9. 凶兵·血影焚沙双刃（焚沙 / 双闪 / 沙暴）
  fensha_atk: mkSvg(`<path d="M102,16 C116,42 94,82 42,104 L30,90 C70,70 88,42 102,16 Z" fill="#ffe09c" stroke="#1c1816" stroke-width="6.5" stroke-linejoin="round"/><path d="M26,16 C12,42 34,82 86,104 L98,90 C58,70 40,42 26,16 Z" fill="#ff5e36" stroke="#1c1816" stroke-width="6.5" stroke-linejoin="round"/><circle cx="64" cy="68" r="9" fill="#fff6d6" stroke="#1c1816" stroke-width="4"/>`),
  fensha_q:   mkSvg(`<polyline points="20,104 98,74 30,44 108,18" fill="none" stroke="#1c1816" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/><polyline points="20,104 98,74 30,44 108,18" fill="none" stroke="#ff683b" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><polyline points="20,104 98,74 30,44 108,18" fill="none" stroke="#ffe59e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`),
  fensha_e:   mkSvg(`<path d="M22,30 Q64,14 106,30 Q84,48 42,44 Q98,58 96,74 Q54,84 36,78 Q82,92 74,108 Q54,116 46,104" fill="none" stroke="#1c1816" stroke-width="16" stroke-linecap="round"/><path d="M22,30 Q64,14 106,30 Q84,48 42,44 Q98,58 96,74 Q54,84 36,78 Q82,92 74,108" fill="none" stroke="#ff6a38" stroke-width="9" stroke-linecap="round"/><path d="M32,30 Q64,20 96,30 M46,60 Q72,56 88,68" fill="none" stroke="#ffe599" stroke-width="4" stroke-linecap="round"/>`),

  // 10. 魔兵·绯烟血莲刃（绯烟 / 分莲 / 涅槃）
  xuelian_atk: mkSvg(`<path d="M18,108 L36,90" stroke="#1c1816" stroke-width="14" stroke-linecap="round"/><path d="M18,108 L36,90" stroke="#52162c" stroke-width="7" stroke-linecap="round"/><polygon points="28,78 46,74 54,82 50,100" fill="#f0b84c" stroke="#1c1816" stroke-width="5" stroke-linejoin="round"/><path d="M104,14 C118,38 96,78 48,96 L38,84 C78,66 90,38 104,14 Z" fill="#ff3668" stroke="#1c1816" stroke-width="6.5" stroke-linejoin="round"/><path d="M98,24 C104,42 86,68 50,84" fill="none" stroke="#ffe28a" stroke-width="4" stroke-linecap="round"/><circle cx="28" cy="40" r="6" fill="#ff6e96" stroke="#1c1816" stroke-width="3"/>`),
  xuelian_q:   mkSvg(`<path d="M18,22 C54,32 88,66 110,106" fill="none" stroke="#1c1816" stroke-width="15" stroke-linecap="round"/><path d="M18,22 C54,32 88,66 110,106" fill="none" stroke="#ff3868" stroke-width="8" stroke-linecap="round"/><path d="M110,22 C74,32 40,66 18,106" fill="none" stroke="#1c1816" stroke-width="15" stroke-linecap="round"/><path d="M110,22 C74,32 40,66 18,106" fill="none" stroke="#ffd86e" stroke-width="7" stroke-linecap="round"/><polygon points="64,36 74,56 64,74 54,56" fill="#ff5c8a" stroke="#1c1816" stroke-width="4.5"/><circle cx="64" cy="56" r="6" fill="#fff7d6"/>`),
  xuelian_e:   mkSvg(`<ellipse cx="64" cy="98" rx="46" ry="14" fill="#3a1024" stroke="#1c1816" stroke-width="6"/><polygon points="64,16 80,54 64,92 48,54" fill="#ff2e62" stroke="#1c1816" stroke-width="5.5" stroke-linejoin="round"/><polygon points="26,38 56,58 50,92 22,74" fill="#e82458" stroke="#1c1816" stroke-width="5" stroke-linejoin="round"/><polygon points="102,38 106,74 78,92 72,58" fill="#e82458" stroke="#1c1816" stroke-width="5" stroke-linejoin="round"/><polygon points="42,26 60,52 44,78 30,52" fill="#ff78a2" stroke="#1c1816" stroke-width="4"/><polygon points="86,26 98,52 84,78 68,52" fill="#ff78a2" stroke="#1c1816" stroke-width="4"/><circle cx="64" cy="64" r="10" fill="#ffe47a" stroke="#1c1816" stroke-width="4"/>`)
};

/* ============================================================================
 * 二、特殊神兵 3D 器灵演出与专属飞剑阵构造器
 * ============================================================================ */

/** 《天罡锁龙网》与《无涯归墟剑》3D 剑阵演出（替代原简易八面体） */
export function spawnWuyaSwordFormation(G, c, count, life, mode) {
  const { fx } = G;
  if (mode === "net") {
    // 六剑天罡雷火锁龙阵：地面海月天罡阵印 + 六柄立体鎏金古剑倒插成六芒牢笼 + 雷火光链交织
    fx.runeCircle(c.x, c.y, c.z, 3.3, life, { palette: "gold", texUrl: VFX_ASSETS.oceanRune.url, rotSpeed: 1.6 });
    const grp = new THREE.Group();
    grp.position.set(c.x, c.y, c.z);
    const pts = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const px = Math.cos(a) * 2.55, pz = Math.sin(a) * 2.55;
      pts.push([px, pz]);
      const sw = new THREE.Mesh(getSwordBladeGeo(), glowMat(i % 2 ? 0xffe078 : 0x76f6ff, 0.94));
      sw.userData.sharedGeo = true;
      sw.scale.set(1.5, 1.5, 2.2);
      sw.rotation.x = Math.PI / 2; // 剑尖直插地面
      sw.position.set(px, 1.35, pz);
      grp.add(sw);
    }
    // 六边形雷火锁龙链环 + 交叉封魔金线
    const ringMat = glowMat(0xffaa38, 0.85);
    const hexRing = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.045, 5, 6), ringMat);
    hexRing.rotation.x = Math.PI / 2; hexRing.position.y = 0.85;
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.032, 5, 6), glowMat(0x7af8ff, 0.8));
    innerRing.rotation.x = Math.PI / 2; innerRing.rotation.z = Math.PI / 6; innerRing.position.y = 0.45;
    grp.add(hexRing, innerRing);
    markFxTree(grp);
    fx.spawnMesh(grp, {
      life, disposeGeo: true,
      update: (f, k) => {
        const drop = k < 0.14 ? (1 - k / 0.14) * 2.4 : 0;
        grp.position.y = c.y + drop;
        innerRing.rotation.z = Math.PI / 6 + k * 3.2;
        ringMat.opacity = 0.85 * (1 - k * 0.65);
      }
    });
    fx.flashLight(c.x, c.y + 1.4, c.z, 0xffc864, 5.5, 9, 0.35);
    return;
  }

  // mode === "merge"：三十六天罡飞剑飓风盘旋升空归一
  fx.runeCircle(c.x, c.y, c.z, 4.1, life + 0.3, { palette: "gold", texUrl: VFX_ASSETS.oceanRune.url, rotSpeed: 3.4 });
  const total = Math.max(count, 24);
  for (let i = 0; i < total; i++) {
    const a = (i / total) * Math.PI * 2;
    const tier = i % 3;
    const sw = new THREE.Mesh(getSwordBladeGeo(), glowMat(tier === 0 ? 0xffe47a : tier === 1 ? 0x7ef8ff : 0xffffff, 0.92));
    sw.userData.sharedGeo = true;
    sw.scale.set(1.3, 1.3, 1.85);
    sw.layers.set(LAYER_FX);
    const r0 = 2.8 + tier * 0.55;
    fx.spawnMesh(sw, {
      life,
      update: (_, k) => {
        const ang = a + k * 7.2;
        const rad = r0 * (1 - k * 0.92);
        const ny = c.y + 0.4 + tier * 0.45 + Math.pow(k, 1.2) * 5.2;
        sw.position.set(c.x + Math.cos(ang) * rad, ny, c.z + Math.sin(ang) * rad);
        sw.lookAt(c.x, c.y + 5.8, c.z);
      }
    });
  }
}

/** 《无涯归墟剑》十丈古苍天罡归墟巨剑轰然坠地（使用 Blender 5.3 guixuGiantSword 实体网格） */
export function spawnGuixuGiantDrop(G, c) {
  const { fx } = G;
  const grp = new THREE.Group();
  grp.position.set(c.x, c.y + 6.2, c.z);
  const sword = makeV080FxMesh("guixuGiantSword", { opacity: 0.98 });
  sword.scale.setScalar(1.35);
  const aura = makeV080FxMesh("guixuGiantSword", { opacity: 0.45, additive: true, tint: 0xffe888 });
  aura.scale.set(1.62, 1.38, 1.62);
  const shock = new THREE.Mesh(new THREE.RingGeometry(0.4, 3.8, 24), glowMat(0xffe27a, 0.88));
  shock.rotation.x = -Math.PI / 2; shock.position.y = 0.08;
  grp.add(sword, aura, shock);
  markFxTree(grp);
  fx.spawnMesh(grp, {
    life: 1.05, disposeGeo: true,
    update: (_, k) => {
      const fall = k < 0.16 ? (1 - k / 0.16) * 6.2 : 0;
      grp.position.y = c.y + fall;
      const fade = k > 0.72 ? 1 - (k - 0.72) / 0.28 : 1;
      sword.material.opacity = 0.98 * fade;
      aura.material.opacity = 0.45 * fade;
      const rs = k < 0.16 ? 0.1 : Math.min(1.4, (k - 0.16) * 2.8);
      shock.scale.setScalar(rs);
      shock.material.opacity = k < 0.16 ? 0 : 0.88 * Math.max(0, 1 - (k - 0.16) * 1.5);
    }
  });
  fx.flipbook(c.x, c.y + 1.8, c.z, { texUrl: VFX_ASSETS.alchemyBoom.url, size: 6.2, life: 0.82, palette: "gold", preserveColor: true });
  fx.burst(c.x, c.y + 0.3, c.z, 34, { color: [0xffe47a, 0x7ef8ff, 0xffffff], glow: 1, speed: 7.4, life: 0.65, size: 0.16, up: 1.1 });
  fx.flashLight(c.x, c.y + 2.4, c.z, 0xffe280, 9.0, 14, 0.5);
}

/** 《碧海明月夜》高悬海月投影 + 水波月域 + 月华剑雨（持续 6.0 秒领域） */
function spawnBihaiMoonDomain(fx, x, y, z) {
  fx.runeCircle(x, y, z, 5.3, 6.0, { palette: "ice", texUrl: VFX_ASSETS.oceanRune.url, rotSpeed: 0.65 });
  const grp = new THREE.Group();
  grp.position.set(x, y, z);

  // 高空皎洁海月实体球 + 银白月晕环 + 垂落月华光幕柱
  const moon = new THREE.Mesh(new THREE.SphereGeometry(0.72, 16, 12), glowMat(0xfffbe6, 0.96));
  moon.position.y = 4.35;
  const corona = new THREE.Mesh(new THREE.RingGeometry(0.82, 1.38, 24), glowMat(0x9ef0ff, 0.62));
  corona.position.y = 4.35; corona.rotation.x = 0.55;
  const beamMat = createFlowScrollMat({ palette: "ice", scroll: [0.4, 1.8], scale: [3.2, 2.2], fps: 12, pixelGrid: 32, edgeFadeU: 0, edgeFadeV: 0.25, boost: 0.95 });
  const beam = new THREE.Mesh(getPillarGeo({ rBottom: 4.8, rTop: 1.2, height: 4.3, bulge: 0.05 }), beamMat);
  beam.userData.sharedGeo = true;
  beam.position.y = 0.05;
  // 地面水波涟漪双环
  const ripA = new THREE.Mesh(new THREE.RingGeometry(4.6, 5.05, 32), glowMat(0x7eeeff, 0.72));
  ripA.rotation.x = -Math.PI / 2; ripA.position.y = 0.09;
  const ripB = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.5, 28), glowMat(0xfff8dc, 0.55));
  ripB.rotation.x = -Math.PI / 2; ripB.position.y = 0.1;
  grp.add(moon, corona, beam, ripA, ripB);
  markFxTree(grp);

  let rainAcc = 0;
  fx.spawnMesh(grp, {
    life: 6.0, disposeGeo: true,
    update: (_, k, dt) => {
      const fade = k < 0.08 ? k / 0.08 : k > 0.88 ? (1 - k) / 0.12 : 1;
      moon.material.opacity = 0.96 * fade;
      corona.material.opacity = 0.62 * fade;
      corona.rotation.z = k * 8.5;
      beam.rotation.y = k * 2.4;
      const pulse = 0.65 + (k * 6 % 1) * 0.85;
      ripB.scale.setScalar(pulse);
      ripB.material.opacity = 0.55 * (1 - (k * 6 % 1)) * fade;
      // 周期降下晶莹月华飞剑雨
      rainAcc += dt || 0.016;
      if (rainAcc >= 0.28 && k < 0.9) {
        rainAcc = 0;
        const ang = Math.random() * Math.PI * 2, rad = Math.sqrt(Math.random()) * 4.4;
        const sx = x + Math.cos(ang) * rad, sz = z + Math.sin(ang) * rad;
        const sw = makeV080FxMesh("bihaiSword", { opacity: 0.88, additive: true });
        sw.scale.setScalar(1.25);
        sw.rotation.x = Math.PI / 2;
        fx.spawnMesh(sw, {
          life: 0.36,
          update: (__, sk) => {
            sw.position.set(sx, y + (1 - sk) * 3.9 + 0.15, sz);
            if (sk > 0.82) sw.material.opacity = 0.88 * (1 - sk) / 0.18;
          }
        });
        fx.ring(sx, y + 0.07, sz, 0.75, 0xb8f6ff, 0.24, true);
      }
    }
  });
  fx.flashLight(x, y + 3.2, z, 0xb8f2ff, 6.2, 12, 0.65);
}

/* ============================================================================
 * 三、DEFAULT_SPECIAL_VFX（作为 fx.specialVfx 原型挂载，兼容回归测试覆盖与 delete 还原）
 * ============================================================================ */
export const DEFAULT_SPECIAL_VFX = {
  /** 1. 凶兵·黑鳞断岳刀：拖刀熔岩火星 / 第 3 段三连黑鳞熔岩火柱 / Q 黑炎魔爪裂空 / E 断岳火山崩天 */
  sb_duanyue({ fx, action, index, face, origin, target }) {
    const dx = Math.sin(face), dz = Math.cos(face);
    if (action === "attack") {
      fx.slashArc(origin.x, origin.y, origin.z, face, {
        palette: index === 1 ? "fire" : "abyss", radius: 2.35 + index * 0.25,
        dir: index === 1 ? -1 : 1, tilt: index === 2 ? 0.45 : 0.16, life: 0.3
      });
      fx.burst(origin.x + dx * 1.4, origin.y + 0.35, origin.z + dz * 1.4, 12, {
        color: [0xff6828, 0x9b42ff, 0xffe082], glow: 1, speed: 4.5, life: 0.38, size: 0.12
      });
      if (index === 1) {
        // 第 2 式跃空重劈（duanyue_abyss_slam）：向前依次炸起 3 道立体黑鳞熔岩火柱！
        for (let step = 0; step < 3; step++) {
          const dist = 2.0 + step * 1.65;
          const px = origin.x + dx * dist, pz = origin.z + dz * dist, py = fx.groundH(px, pz);
          fx.schedule(step * 0.09, () => {
            const pMat = createFlowScrollMat({ palette: step % 2 ? "fire" : "abyss", scroll: [1.2, -4.6], scale: [3.2, 2.4], fps: 14, pixelGrid: 28, boost: 1.18 });
            const pm = new THREE.Mesh(getPillarGeo({ rBottom: 0.62 + step * 0.08, rTop: 0.36, height: 3.2 + step * 0.45, bulge: 0.18 }), pMat);
            pm.position.set(px, py + 0.02, pz);
            fx.spawnMesh(pm, { life: 0.42, update: (_, k) => { pm.scale.set(0.75 + k * 0.55, Math.sin(Math.min(1, k * 1.3) * Math.PI * 0.8) + 0.2, 0.75 + k * 0.55); } });
            fx.flipbook(px, py + 1.25, pz, { texUrl: VFX_ASSETS.abyssEruption.url, size: 2.8 + step * 0.35, life: 0.56, palette: "fire", preserveColor: true });
            fx.ring(px, py + 0.08, pz, 1.35 + step * 0.2, 0xff5a28, 0.32, true);
          });
        }
      }
    } else if (action === "q") {
      // Q《黑鳞噬血劈》：巨型三爪立体黑炎魔爪撕裂前方 + 噬血灵珠回流
      for (const off of [-0.42, 0, 0.42]) {
        const grp = new THREE.Group();
        const cm = new THREE.Mesh(getCrescentWaveGeo({ radius: 1.75, tube: 0.15 }), glowMat(off === 0 ? 0xff3038 : 0x8c2eff, 0.92));
        cm.userData.sharedGeo = true;
        cm.rotation.set(0.35, face + off * 0.35, Math.PI / 2 + off * 0.55);
        grp.position.set(origin.x + dx * 2.1 + Math.cos(face) * off * 0.9, origin.y + 1.15, origin.z + dz * 2.1 - Math.sin(face) * off * 0.9);
        grp.add(cm); markFxTree(grp);
        fx.spawnMesh(grp, {
          life: 0.38,
          update: (_, k) => { grp.position.x += dx * 0.12; grp.position.z += dz * 0.12; grp.scale.setScalar(0.85 + k * 0.75); cm.material.opacity = 0.92 * (1 - k); }
        });
      }
      // 噬血灵珠自目标处飞回主角胸口
      for (let b = 0; b < 4; b++) {
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 1), glowMat(0xff2a44, 0.95));
        const sx = target.x + (b - 1.5) * 0.35, sz = target.z + (b % 2 - 0.5) * 0.35;
        fx.spawnMesh(orb, {
          life: 0.46, disposeGeo: true,
          update: (_, k) => {
            orb.position.set(THREE.MathUtils.lerp(sx, origin.x, k), origin.y + 0.9 + Math.sin(k * Math.PI) * 0.85, THREE.MathUtils.lerp(sz, origin.z, k));
            orb.scale.setScalar(1.1 - k * 0.5);
          }
        });
      }
      fx.flashLight(target.x, target.y + 1.3, target.z, 0xff2e44, 7.0, 10, 0.35);
    } else if (action === "e") {
      // E《断岳崩天阵》：火山裂地深渊魔阵 + 八枚破土黑鳞火山岩刺簇
      fx.runeCircle(origin.x, origin.y, origin.z, 4.3, 0.95, { palette: "abyss", texUrl: VFX_ASSETS.abyssRune.url, rotSpeed: -2.2 });
      const spikes = new THREE.Group();
      spikes.position.set(origin.x, origin.y, origin.z);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.2, 5), glowMat(i % 2 ? 0xff4e22 : 0x7a2eff, 0.88));
        sp.position.set(Math.cos(a) * 2.5, 0.9, Math.sin(a) * 2.5);
        sp.rotation.set(Math.sin(a) * 0.38, 0, -Math.cos(a) * 0.38);
        spikes.add(sp);
      }
      markFxTree(spikes);
      fx.spawnMesh(spikes, {
        life: 0.68, disposeGeo: true,
        update: (_, k) => {
          const rise = k < 0.2 ? k / 0.2 : 1;
          spikes.scale.set(1, rise, 1);
          if (k > 0.6) spikes.children.forEach((c) => { c.material.opacity = 0.88 * (1 - k) / 0.4; });
        }
      });
      fx.flipbook(origin.x, origin.y + 1.8, origin.z, { texUrl: VFX_ASSETS.alchemyBoom.url, size: 5.8, life: 0.78, palette: "fire", preserveColor: true });
      fx.flashLight(origin.x, origin.y + 1.8, origin.z, 0xff5424, 8.5, 13, 0.45);
    }
  },

  /** 2. 神兵·青冥幽影剑：双刀流十字交剪 / 背刺冥蚀印环 / Q 鬼步幽影残像 / E 双青影剑客分身合击 */
  sb_qingming({ fx, action, index, face, origin, target }) {
    if (action === "attack") {
      if (index === 4) {
        // 第 5 式归鞘弹格引爆冥蚀：剑鞘口迸发幽青十字剑芒星闪
        fx.ring(origin.x, origin.y + 0.95, origin.z, 1.65, 0x62ffe0, 0.26, true);
        fx.sparkle(origin.x, origin.y + 0.95, origin.z, 0x7affea, 10);
      } else {
        fx.slashArc(origin.x, origin.y, origin.z, face, { palette: "wood", radius: 1.95 + (index === 3 ? 0.55 : 0), arc: index === 3 ? Math.PI * 1.9 : Math.PI * 0.88, dir: index % 2 ? -1 : 1, tilt: index === 3 ? 0.05 : 0.24, life: 0.22 });
        if (index === 1 || index === 2 || index === 3) {
          // 双刀流左手幽青副剑同步交叉斩出第二道十字弧光！
          fx.slashArc(origin.x, origin.y, origin.z, face, { palette: "sword", radius: 1.85 + (index === 3 ? 0.45 : 0), dir: index % 2 ? 1 : -1, tilt: index === 3 ? -0.05 : -0.32, life: 0.24 });
        }
      }
      // 目标脚下浮现旋转幽冥蚀印环
      const mark = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.82, 6), glowMat(0x3effd8, 0.82));
      mark.rotation.x = -Math.PI / 2; mark.position.set(target.x, fx.groundH(target.x, target.z) + 0.08, target.z);
      fx.spawnMesh(mark, { life: 0.34, disposeGeo: true, update: (_, k) => { mark.rotation.z = k * 5.2; mark.scale.setScalar(0.8 + k * 0.55); mark.material.opacity = 0.82 * (1 - k); } });
    } else if (action === "q") {
      // Q《青冥鬼步斩》：原地留下持青冥剑的幽青刺客虚影 + 终点十字鬼斩
      const clone = new THREE.Group();
      clone.position.set(origin.x, origin.y, origin.z); clone.rotation.y = face;
      const bodyMat = glowMat(0x36f2cc, 0.72);
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.74, 0.24), bodyMat); torso.position.y = 0.92;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), bodyMat); head.position.y = 1.46;
      const sw = makeV080FxMesh("qingmingSword", { opacity: 0.9, additive: true });
      sw.position.set(0.34, 1.0, 0.32); sw.rotation.set(-0.3, 0.2, 0.5);
      clone.add(torso, head, sw); markFxTree(clone);
      fx.spawnMesh(clone, { life: 0.48, disposeGeo: true, update: (_, k) => { bodyMat.opacity = 0.72 * (1 - k); sw.material.opacity = 0.9 * (1 - k); } });
      fx.slashArc(target.x, target.y, target.z, face, { palette: "wood", radius: 2.3, dir: 1, tilt: 0.38, life: 0.28 });
      fx.slashArc(target.x, target.y, target.z, face, { palette: "sword", radius: 2.3, dir: -1, tilt: -0.38, life: 0.28 });
    } else if (action === "e") {
      // E《冥海剑影狱》：在目标左右两侧凝现两尊手持青冥剑的幽影剑客分身交替穿刺合击！
      fx.runeCircle(target.x, fx.groundH(target.x, target.z), target.z, 3.6, 1.35, { palette: "wood", texUrl: VFX_ASSETS.oceanRune.url, rotSpeed: -2.8 });
      for (const side of [-1, 1]) {
        const ang = face + side * (Math.PI * 0.58);
        const clone = new THREE.Group();
        const bodyMat = glowMat(side < 0 ? 0x38ffd8 : 0x62e8ff, 0.78);
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.72, 0.24), bodyMat); torso.position.y = 0.92;
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), bodyMat); head.position.y = 1.46;
        const swR = makeV080FxMesh("qingmingSword", { opacity: 0.95, additive: true });
        swR.position.set(0.28, 1.02, 0.38);
        const swL = makeV080FxMesh("qingmingSword", { opacity: 0.85, additive: true });
        swL.position.set(-0.28, 0.98, 0.34);
        clone.add(torso, head, swR, swL); markFxTree(clone);
        fx.spawnMesh(clone, {
          life: 1.25, disposeGeo: true,
          update: (_, k) => {
            const orbit = ang + k * Math.PI * 2.4 * side;
            const rad = 2.15 * (0.65 + 0.35 * Math.cos(k * Math.PI * 6));
            const ty = fx.groundH(target.x, target.z);
            clone.position.set(target.x + Math.cos(orbit) * rad, ty + Math.sin(k * Math.PI) * 0.18, target.z + Math.sin(orbit) * rad);
            clone.lookAt(target.x, ty + 0.95, target.z);
            const fade = k > 0.78 ? (1 - k) / 0.22 : 1;
            bodyMat.opacity = 0.78 * fade; swR.material.opacity = 0.95 * fade; swL.material.opacity = 0.85 * fade;
          }
        });
      }
      fx.flashLight(target.x, target.y + 1.4, target.z, 0x4effdc, 6.5, 10, 0.5);
    }
  },

  /** 3. 仙兵·碧海潮生剑：叠浪水韵剑弧 / Q 潮汐剑涡水龙卷剑眼 / E 碧海明月夜高悬海月剑雨领域 */
  sb_bihai({ fx, action, index, face, origin, target }) {
    const dx = Math.sin(face), dz = Math.cos(face);
    if (action === "attack") {
      fx.slashArc(origin.x, origin.y, origin.z, face, { palette: "ice", radius: 2.05 + index * 0.14, dir: index % 2 ? -1 : 1, tilt: 0.15, life: 0.26 });
      fx.burst(origin.x + dx * 1.3, origin.y + 0.85, origin.z + dz * 1.3, 9, { color: [0x8ef2ff, 0xffffff, 0x38b6f0], glow: 1, speed: 3.4, life: 0.34, size: 0.09, grav: 3 });
      if (index === 3) {
        const wave = new THREE.Mesh(getCrescentWaveGeo({ radius: 1.55, tube: 0.11 }), glowMat(0x9ef6ff, 0.9));
        wave.userData.sharedGeo = true;
        wave.rotation.set(Math.PI / 2, 0, -face);
        wave.position.set(origin.x + dx * 1.8, origin.y + 0.95, origin.z + dz * 1.8);
        fx.spawnMesh(wave, { life: 0.36, update: (_, k) => { wave.position.x += dx * 0.16; wave.position.z += dz * 0.16; wave.scale.setScalar(1 + k * 0.55); wave.material.opacity = 0.9 * (1 - k); } });
        fx.flipbook(target.x, target.y + 0.95, target.z, { texUrl: VFX_ASSETS.tideBurst.url, size: 2.9, life: 0.52, palette: "ice", preserveColor: true });
      }
    } else if (action === "q") {
      // Q《潮汐剑涡》：立体旋转水龙卷 + 中央镇涡碧海仙剑剑眼 + Google Flow 海潮爆浪
      const gy = fx.groundH(target.x, target.z);
      fx.runeCircle(target.x, gy, target.z, 3.5, 1.35, { palette: "ice", texUrl: VFX_ASSETS.oceanRune.url, rotSpeed: 3.6 });
      const grp = new THREE.Group();
      grp.position.set(target.x, gy + 0.04, target.z);
      const vMat = createFlowScrollMat({ palette: "ice", scroll: [2.6, -3.4], scale: [3.6, 2.4], fps: 14, pixelGrid: 32, edgeFadeU: 0, edgeFadeV: 0.2, boost: 1.15 });
      const tornado = new THREE.Mesh(getVortexGeo({ rBottom: 0.5, rTop: 2.55, height: 3.3, twist: Math.PI * 2.2 }), vMat);
      tornado.userData.sharedGeo = true;
      const eyeSword = makeV080FxMesh("bihaiSword", { opacity: 0.96 });
      eyeSword.scale.setScalar(2.1); eyeSword.rotation.x = Math.PI / 2; eyeSword.position.y = 2.45;
      grp.add(tornado, eyeSword); markFxTree(grp);
      fx.spawnMesh(grp, {
        life: 1.3, disposeGeo: true,
        update: (_, k) => {
          tornado.rotation.y = k * 11.5;
          eyeSword.rotation.z = -k * 9.0;
          const fade = k > 0.78 ? (1 - k) / 0.22 : 1;
          eyeSword.material.opacity = 0.96 * fade;
        }
      });
      fx.flipbook(target.x, gy + 1.35, target.z, { texUrl: VFX_ASSETS.tideBurst.url, size: 4.2, life: 0.75, palette: "ice", preserveColor: true });
      fx.flashLight(target.x, gy + 1.8, target.z, 0x7ceeff, 6.2, 10, 0.5);
    } else if (action === "e") {
      // E《碧海明月夜》
      spawnBihaiMoonDomain(fx, origin.x, fx.groundH(origin.x, origin.z), origin.z);
    }
  },

  /** 4. 奇兵·无涯三十六剑匣：天罡剑印 / 第 4 段「三十六天罡孔雀开屏」扇形万剑羽屏（严禁改动 fx.objs 计数！） */
  sb_wuya({ fx, action, index, face, origin }) {
    if (action !== "attack") return;
    if (index < 3) {
      const seal = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.68 + index * 0.12, 8), glowMat(0x7af6ff, 0.78));
      seal.position.set(origin.x, origin.y + 1.22, origin.z);
      seal.rotation.y = face;
      fx.spawnMesh(seal, { life: 0.24, disposeGeo: true, update: (_, k) => { seal.rotation.z = k * 4.5; seal.scale.setScalar(0.85 + k * 0.5); seal.material.opacity = 0.78 * (1 - k); } });
    } else {
      // 第 4 段「三十六天罡孔雀开屏」：主角身后展开 15 柄鎏金青玉悬浮剑羽半圆屏风！
      fx.runeCircle(origin.x, origin.y, origin.z, 2.9, 0.55, { palette: "gold", texUrl: VFX_ASSETS.oceanRune.url, rotSpeed: 2.5 });
      const fan = new THREE.Group();
      fan.position.set(origin.x, origin.y + 1.25, origin.z);
      fan.rotation.y = face;
      const N = 15;
      for (let s = 0; s < N; s++) {
        const u = (s / (N - 1)) * 2 - 1; // -1 .. +1
        const ang = u * Math.PI * 0.62;
        const sw = new THREE.Mesh(getSwordBladeGeo(), glowMat(s % 2 ? 0xffe27a : 0x7af8ff, 0.94));
        sw.userData.sharedGeo = true;
        sw.scale.set(0.95, 0.95, 1.45);
        sw.position.set(Math.sin(ang) * 1.45, Math.cos(ang) * 1.15 + 0.15, -0.32);
        sw.rotation.set(-0.22, 0, -ang);
        fan.add(sw);
      }
      markFxTree(fan);
      fx.spawnMesh(fan, {
        life: 0.48,
        update: (_, k) => {
          const open = k < 0.24 ? 0.45 + (k / 0.24) * 0.65 : 1.1 + (k - 0.24) * 0.18;
          fan.scale.setScalar(open);
          const fade = k > 0.6 ? (1 - k) / 0.4 : 1;
          fan.children.forEach((c) => { c.material.opacity = 0.94 * fade; });
        }
      });
      fx.flashLight(origin.x, origin.y + 1.6, origin.z, 0xffe484, 6.0, 9.5, 0.32);
    }
  },

  /** 5. 奇兵·沧溟龙魂杖：双水蛟螺旋扑击+深海禁锢水泡球 / Q 怒海蛟龙盘缚 / E 紫霄龙王怒天降雷龙俯冲 */
  sb_longhun({ fx, action, index, face, origin, target }) {
    const gy = fx.groundH(target.x, target.z);
    if (action === "attack") {
      if (index === 0) {
        // 第 1 式：双水蛟螺旋缠绕突进
        for (const sgn of [-1, 1]) {
          const jiao = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 1), glowMat(sgn > 0 ? 0x58eeff : 0x9b74ff, 0.92));
          fx.spawnMesh(jiao, {
            life: 0.32, disposeGeo: true,
            update: (_, k) => {
              const sp = k * Math.PI * 3.5 + (sgn > 0 ? 0 : Math.PI);
              const bx = THREE.MathUtils.lerp(origin.x, target.x, k), bz = THREE.MathUtils.lerp(origin.z, target.z, k);
              jiao.position.set(bx + Math.cos(sp) * 0.36, origin.y + 0.95 + Math.sin(sp) * 0.28, bz + Math.sin(sp) * 0.36);
            }
          });
        }
      } else if (index === 1) {
        // 第 2 式顿杖水牢：目标深海水泡禁锢球 + 脚下震杖水环
        fx.ring(origin.x, origin.y + 0.08, origin.z, 1.5, 0x6ef2ff, 0.28, true);
        const bubble = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 10), glowMat(0x62ecff, 0.36));
        bubble.position.set(target.x, gy + 0.95, target.z);
        fx.spawnMesh(bubble, { life: 0.46, disposeGeo: true, update: (_, k) => { bubble.scale.setScalar(0.75 + Math.sin(k * Math.PI) * 0.42); bubble.material.opacity = 0.36 * (1 - k); } });
      } else if (index === 2) {
        // 第 3 式离地盘杖雷链：周身紫电水环
        fx.ring(origin.x, origin.y + 0.95, origin.z, 1.8, 0xb88eff, 0.28, true);
      } else {
        // 第 4 式擎杖真龙轰顶：脚下海月雷阵 + 巨型水龙爆浪
        fx.runeCircle(target.x, gy, target.z, 3.2, 0.72, { palette: "thunder", texUrl: VFX_ASSETS.oceanRune.url, rotSpeed: 3.2 });
        fx.flipbook(target.x, gy + 1.35, target.z, { texUrl: VFX_ASSETS.tideBurst.url, size: 4.2, life: 0.7, palette: "ice", preserveColor: true });
      }
    } else if (action === "q") {
      // Q《怒海蛟龙缚》：Blender 3D 水雷苍龙自旋涡拔地盘绕锁敌 + 巨型禁锢水球
      fx.runeCircle(target.x, gy, target.z, 3.6, 1.35, { palette: "ice", texUrl: VFX_ASSETS.oceanRune.url, rotSpeed: -3.2 });
      const grp = new THREE.Group();
      grp.position.set(target.x, gy + 0.2, target.z);
      const dragon = makeV080FxMesh("azureDragonPhantom", { opacity: 0.92 });
      dragon.scale.setScalar(1.35);
      const prison = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 1), glowMat(0x4ee8ff, 0.26));
      prison.position.y = 1.05;
      grp.add(dragon, prison); markFxTree(grp);
      fx.spawnMesh(grp, {
        life: 1.25, disposeGeo: true,
        update: (_, k) => {
          const ang = k * Math.PI * 3.2;
          dragon.position.set(Math.cos(ang) * 1.15, 0.35 + k * 1.45, Math.sin(ang) * 1.15);
          dragon.rotation.set(-0.28, -ang + Math.PI / 2, 0.2);
          const fade = k > 0.76 ? (1 - k) / 0.24 : 1;
          dragon.material.opacity = 0.92 * fade;
          prison.material.opacity = 0.26 * fade;
          prison.rotation.y = k * 2.5;
        }
      });
      fx.flipbook(target.x, gy + 1.2, target.z, { texUrl: VFX_ASSETS.tideBurst.url, size: 4.0, life: 0.7, palette: "ice", preserveColor: true });
    } else if (action === "e") {
      // E《紫霄龙王怒》：巨型水雷苍龙虚影携紫霄天雷自九天俯冲轰海！
      fx.runeCircle(target.x, gy, target.z, 4.4, 1.1, { palette: "thunder", texUrl: VFX_ASSETS.oceanRune.url, rotSpeed: 3.4 });
      const dragon = makeV080FxMesh("azureDragonPhantom", { opacity: 0.96 });
      dragon.scale.setScalar(2.15);
      fx.spawnMesh(dragon, {
        life: 0.88,
        update: (_, k) => {
          const dive = Math.min(1, k / 0.48);
          dragon.position.set(
            THREE.MathUtils.lerp(origin.x, target.x, dive),
            THREE.MathUtils.lerp(gy + 6.4, gy + 0.75, dive * dive),
            THREE.MathUtils.lerp(origin.z, target.z, dive)
          );
          dragon.lookAt(target.x, gy + 0.2, target.z);
          if (k > 0.62) dragon.material.opacity = 0.96 * (1 - k) / 0.38;
        }
      });
      fx.schedule(0.38, () => {
        const bolt = new THREE.Mesh(createLightningBoltGeo({ height: 8.8, segments: 10, jitter: 0.95, widthTop: 0.52, widthBottom: 0.28, branches: 4 }), createLightningMat({ palette: "thunder", fps: 18, boost: 1.2 }));
        bolt.position.set(target.x, gy + 0.05, target.z);
        fx.spawnMesh(bolt, { life: 0.42, disposeGeo: true });
        fx.flipbook(target.x, gy + 1.7, target.z, { texUrl: VFX_ASSETS.tideBurst.url, size: 5.4, life: 0.8, palette: "ice", preserveColor: true });
        fx.flipbook(target.x, gy + 2.1, target.z, { texUrl: VFX_ASSETS.thunderBurst.url, size: 4.8, life: 0.75, palette: "thunder", preserveColor: true });
        fx.flashLight(target.x, gy + 2.2, target.z, 0x8ad8ff, 9.0, 14, 0.42);
      });
    }
  },

  /** 6. 奇兵·镇海玄武拳铠：第 3 段立体玄武龟甲水盾反震 / Q 玄武覆海破浪冲锋残影 / E 怒涛千钧重压水柱 */
  sb_zhenhai({ fx, action, index, face, origin, target }) {
    const dx = Math.sin(face), dz = Math.cos(face);
    if (action === "attack") {
      fx.ring(origin.x + dx * 1.1, origin.y + 0.85, origin.z + dz * 1.1, 1.05 + index * 0.16, 0x6ef2ff, 0.22, true);
      if (index === 2) {
        // 第 3 段「玄武铁壁靠」：身前凝现 Blender 3D 立体六棱玄武龟甲重水神盾与六角水波反震环！
        const sh = makeV080FxMesh("xuanwuCarapaceShield", { opacity: 0.92 });
        sh.position.set(origin.x + dx * 1.15, origin.y + 0.98, origin.z + dz * 1.15);
        sh.rotation.y = face;
        fx.spawnMesh(sh, {
          life: 0.44,
          update: (_, k) => {
            sh.position.x += dx * 0.04; sh.position.z += dz * 0.04;
            sh.scale.setScalar(0.82 + Math.sin(Math.min(1, k * 1.5) * Math.PI * 0.65) * 0.42);
            if (k > 0.58) sh.material.opacity = 0.92 * (1 - k) / 0.42;
          }
        });
        const hex = new THREE.Mesh(new THREE.RingGeometry(0.6, 2.2, 6), glowMat(0x88f8ff, 0.82));
        hex.position.set(origin.x + dx * 1.25, origin.y + 0.98, origin.z + dz * 1.25); hex.rotation.y = face;
        fx.spawnMesh(hex, { life: 0.32, disposeGeo: true, update: (_, k) => { hex.scale.setScalar(0.65 + k * 1.2); hex.material.opacity = 0.82 * (1 - k); } });
      } else if (index === 4) {
        fx.flipbook(origin.x + dx * 1.35, origin.y + 1.05, origin.z + dz * 1.35, { texUrl: VFX_ASSETS.tideBurst.url, size: 3.4, life: 0.58, palette: "ice", preserveColor: true });
      }
    } else if (action === "q") {
      // Q《玄武覆海撞》：沿冲锋轨迹连续凝现 3 尊顶盾破浪的玄武水影与分海浪痕
      for (let s = 0; s < 3; s++) {
        fx.schedule(s * 0.06, () => {
          const u = (s + 1) / 3;
          const px = THREE.MathUtils.lerp(origin.x, target.x, u), pz = THREE.MathUtils.lerp(origin.z, target.z, u);
          const py = fx.groundH(px, pz);
          const sh = makeV080FxMesh("xuanwuCarapaceShield", { opacity: 0.78, additive: true, tint: 0x7ef6ff });
          sh.position.set(px, py + 0.98, pz); sh.rotation.y = face; sh.scale.setScalar(1.15 + s * 0.12);
          fx.spawnMesh(sh, { life: 0.36, update: (_, k) => { sh.material.opacity = 0.78 * (1 - k); } });
          fx.ring(px, py + 0.08, pz, 1.4 + s * 0.25, 0x72f0ff, 0.28, true);
        });
      }
      fx.flipbook(target.x, target.y + 1.1, target.z, { texUrl: VFX_ASSETS.tideBurst.url, size: 3.6, life: 0.6, palette: "ice", preserveColor: true });
    } else if (action === "e") {
      // E《怒涛千钧破》：海底重水阵盘 + 三根冲霄深海重压水柱轰爆！
      const gy = fx.groundH(origin.x, origin.z);
      fx.runeCircle(origin.x, gy, origin.z, 4.3, 0.95, { palette: "ice", texUrl: VFX_ASSETS.oceanRune.url, rotSpeed: -2.4 });
      const offsets = [[0, 0, 1.25], [-1.6, 1.1, 0.85], [1.6, -1.1, 0.85], [0.9, 1.5, 0.8]];
      offsets.forEach(([ox, oz, sc], idx) => {
        const pMat = createFlowScrollMat({ palette: "ice", scroll: [1.4, -5.2], scale: [3.6, 2.6], fps: 14, pixelGrid: 30, boost: 1.2 });
        const col = new THREE.Mesh(getPillarGeo({ rBottom: 0.78 * sc, rTop: 0.48 * sc, height: 5.2 * sc, bulge: 0.16 }), pMat);
        col.position.set(origin.x + ox, gy + 0.02, origin.z + oz);
        fx.spawnMesh(col, {
          life: 0.56 + idx * 0.05,
          update: (_, k) => { col.scale.set(0.7 + k * 0.55, Math.sin(Math.min(1, k * 1.4) * Math.PI * 0.75) + 0.25, 0.7 + k * 0.55); col.rotation.y = k * 4.2; }
        });
      });
      fx.flipbook(origin.x, gy + 1.85, origin.z, { texUrl: VFX_ASSETS.tideBurst.url, size: 5.6, life: 0.82, palette: "ice", preserveColor: true });
      fx.flashLight(origin.x, gy + 2.2, origin.z, 0x62e8ff, 8.2, 13, 0.45);
    }
  },

  /** 7. 仙兵·破军庚金剑：锋矢重剑金罡 / Q 白金巨剑锋矢冲锋锥 / E 庚金万剑杀阵悬空巨剑领域 */
  sb_pojun({ fx, action, index, face, origin, target }) {
    const dx = Math.sin(face), dz = Math.cos(face);
    if (action === "attack") {
      fx.sparkle(origin.x + dx * 1.4, origin.y + 0.95, origin.z + dz * 1.4, 0xfff3b8, 6 + index * 2);
      if (index === 2) {
        const lance = new THREE.Mesh(getCh4MeshGeo("pojunLanceHead", false), glowMat(0xfff4c2, 0.88));
        lance.userData.sharedGeo = true; lance.layers.set(LAYER_FX);
        lance.position.set(origin.x + dx * 0.8, origin.y + 0.92, origin.z + dz * 0.8);
        lance.rotation.y = face;
        fx.spawnMesh(lance, {
          life: 0.28,
          update: (_, k) => {
            lance.position.set(origin.x + dx * (0.8 + k * 4.6), origin.y + 0.92, origin.z + dz * (0.8 + k * 4.6));
            lance.rotation.z = k * 8;
            lance.material.opacity = 0.88 * (1 - k * k);
          }
        });
      }
    } else if (action === "q") {
      // Q《破军冲阵斩》：人剑合一立体白金巨剑锋矢破浪狂突 6.5 米！
      const g = new THREE.Group();
      const lm = glowMat(0xffffff, 0.94); lm.vertexColors = true;
      const head = new THREE.Mesh(getCh4MeshGeo("pojunLanceHead", false), lm);
      head.userData.sharedGeo = true;
      head.scale.set(1.35, 1.35, 1.65);
      const shock = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.06, 6, 18), glowMat(0xffe27a, 0.86));
      g.add(head, shock); markFxTree(g);
      g.position.set(origin.x, origin.y + 0.95, origin.z);
      g.rotation.y = face;
      fx.spawnMesh(g, {
        life: 0.36, disposeGeo: true,
        update: (_, k) => {
          const d = Math.min(1, k * 2.2) * 5.8;
          g.position.set(origin.x + dx * d, origin.y + 0.95, origin.z + dz * d);
          shock.scale.setScalar(0.8 + k * 1.1);
          lm.opacity = 0.94 * (1 - k * k);
          shock.material.opacity = 0.86 * (1 - k);
        }
      });
      fx.flashLight(origin.x + dx * 3.2, origin.y + 1.4, origin.z + dz * 3.2, 0xfff0a8, 7.5, 12, 0.35);
    } else if (action === "e") {
      // E《庚金万剑杀阵》：阵界四周矗立 6 柄白金破军巨剑镇阵 + 旋转庚金星环
      const gy = fx.groundH(target.x, target.z);
      const g = new THREE.Group();
      const sm = glowMat(0xffffff, 0.9); sm.vertexColors = true;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const sw = new THREE.Mesh(getCh4MeshGeo("pojunSword", false), sm);
        sw.userData.sharedGeo = true;
        sw.scale.setScalar(2.4);
        sw.rotation.x = Math.PI / 2;
        sw.position.set(Math.cos(a) * 3.65, 2.2, Math.sin(a) * 3.65);
        g.add(sw);
      }
      const rim = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.055, 6, 36), glowMat(0xffe484, 0.72));
      rim.rotation.x = Math.PI / 2; rim.position.y = 0.14;
      g.add(rim); markFxTree(g);
      g.position.set(target.x, gy, target.z);
      fx.spawnMesh(g, {
        life: 5.0, disposeGeo: true,
        update: (_, k) => {
          g.rotation.y = k * 2.4;
          const fade = Math.min(1, k * 15, (1 - k) * 10);
          sm.opacity = 0.9 * fade;
          rim.material.opacity = 0.72 * fade;
        }
      });
    }
  },

  /** 8. 英魂·守门破阵枪：铁血龙牙枪风 / Q 五米赤金龙枪贯阵 / E 一夫当关镇城铁旗气场 */
  sb_shoumen({ fx, action, index, face, origin }) {
    const dx = Math.sin(face), dz = Math.cos(face);
    if (action === "attack") {
      if (index === 3) {
        // 第 4 式回马挑月：立体赤金新月挑空枪罡
        const arc = new THREE.Mesh(getCrescentWaveGeo({ radius: 2.1, tube: 0.13 }), glowMat(0xff9e4a, 0.9));
        arc.userData.sharedGeo = true; arc.layers.set(LAYER_FX);
        arc.position.set(origin.x + dx * 1.4, origin.y + 1.0, origin.z + dz * 1.4);
        arc.rotation.set(0.32, face, Math.PI / 2);
        fx.spawnMesh(arc, { life: 0.34, update: (_, k) => { arc.position.y += 0.08; arc.scale.setScalar(0.9 + k * 0.55); arc.material.opacity = 0.9 * (1 - k); } });
      }
    } else if (action === "q") {
      // Q《铁血破阵刺》：巨型守门破阵枪虚影向前贯出五米碎盾！
      const spMat = glowMat(0xffffff, 0.92); spMat.vertexColors = true;
      const sp = new THREE.Mesh(getCh4MeshGeo("shoumenSpear", false), spMat);
      sp.userData.sharedGeo = true; sp.layers.set(LAYER_FX);
      sp.scale.set(2.4, 2.4, 2.8);
      sp.position.set(origin.x + dx * 0.8, origin.y + 0.98, origin.z + dz * 0.8);
      sp.rotation.y = face;
      fx.spawnMesh(sp, {
        life: 0.34,
        update: (_, k) => {
          const d = Math.min(1, k * 2.5) * 2.6;
          sp.position.set(origin.x + dx * d, origin.y + 0.98, origin.z + dz * d);
          spMat.opacity = 0.92 * (1 - k * k);
        }
      });
      fx.flashLight(origin.x + dx * 2.6, origin.y + 1.3, origin.z + dz * 2.6, 0xff7a45, 7, 10, 0.32);
    } else if (action === "e") {
      fx.flashLight(origin.x, origin.y + 2.0, origin.z, 0xffb454, 8, 12, 0.5);
    }
  },

  /** 9. 凶兵·血影焚沙双刃：双弯刀灼沙弧火 / Q Z字狂沙双闪 / E 白骨焚沙暴立体火焰沙龙卷 */
  sb_fensha({ fx, action, index, face, origin }) {
    const dx = Math.sin(face), dz = Math.cos(face);
    if (action === "attack") {
      if (index === 4) {
        // 第 5 式焚沙鬼爪爆：双侧交叉赤金火焰鬼爪撕裂
        for (const s of [-1, 1]) {
          const claw = new THREE.Mesh(getCrescentWaveGeo({ radius: 1.65, tube: 0.12 }), glowMat(s > 0 ? 0xff5a32 : 0xffd27a, 0.9));
          claw.userData.sharedGeo = true; claw.layers.set(LAYER_FX);
          claw.position.set(origin.x + dx * 1.45, origin.y + 0.96, origin.z + dz * 1.45);
          claw.rotation.set(0.25, face, s * 0.78);
          fx.spawnMesh(claw, { life: 0.30, update: (_, k) => { claw.scale.setScalar(0.85 + k * 0.7); claw.material.opacity = 0.9 * (1 - k); } });
        }
      }
    } else if (action === "e") {
      // E《白骨焚沙暴》：立体高速旋转的赤金烈焰沙暴龙卷风锥（持续 4.5s）
      const grp = new THREE.Group();
      const vMat = createFlowScrollMat({ palette: "fire", scroll: [3.2, -3.8], scale: [4.2, 2.2], fps: 15, pixelGrid: 32, edgeFadeU: 0, edgeFadeV: 0.22, boost: 1.15 });
      const vortex = new THREE.Mesh(getVortexGeo({ rBottom: 1.35, rTop: 4.4, height: 2.85, twist: Math.PI * 2.5 }), vMat);
      vortex.userData.sharedGeo = true;
      grp.add(vortex); markFxTree(grp);
      grp.position.set(origin.x, origin.y + 0.05, origin.z);
      fx.spawnMesh(grp, {
        life: 4.5, disposeGeo: true,
        update: (_, k) => {
          vortex.rotation.y = k * 28;
          const fade = Math.min(1, k * 12, (1 - k) * 8);
          grp.scale.set(0.92 + 0.08 * Math.sin(k * 20), fade, 0.92 + 0.08 * Math.sin(k * 20));
        }
      });
    }
  },

  /** 10. 魔兵·绯烟血莲刃：四式血蝶花瓣弧光 & 终式立体血莲绽爆 / Q 绯烟·分莲交剪双刃 / E 血莲·涅槃巨型立体血玉红莲噬魂 */
  sb_xuelian({ fx, action, index, face, origin, target }) {
    const dx = Math.sin(face), dz = Math.cos(face);
    const spawnBloom = (bx, by, bz, scale0, life) => {
      const bMat = glowMat(0xffffff, 0.92); bMat.vertexColors = true;
      const lotus = new THREE.Mesh(getCh5MeshGeo("xuelianBloom", false), bMat);
      lotus.userData.sharedGeo = true; lotus.layers.set(LAYER_FX);
      lotus.position.set(bx, by + 0.04, bz);
      fx.spawnMesh(lotus, {
        life, disposeGeo: false,
        update: (_, k) => {
          const open = 0.55 + Math.sin(Math.min(1, k * 2.4) * Math.PI * 0.5) * 0.68;
          lotus.scale.set(scale0 * open, scale0 * (0.78 + 0.36 * k), scale0 * open);
          lotus.rotation.y = face + k * 2.8;
          bMat.opacity = 0.92 * Math.min(1, (1 - k) * 2.4);
        }
      });
    };
    if (action === "attack") {
      fx.burst(origin.x + dx * 1.4, origin.y + 0.95, origin.z + dz * 1.4, index === 3 ? 16 : 8, {
        color: [0xff3a6c, 0xff9ec0, 0xffe07a], glow: 1, speed: 3.6, life: 0.36, size: 0.10, grav: 2.2
      });
      if (index === 2 || index === 3) {
        const wave = new THREE.Mesh(getCrescentWaveGeo({ radius: 1.55 + index * 0.18, tube: 0.11 }), glowMat(index === 3 ? 0xff3d72 : 0xff88b0, 0.9));
        wave.userData.sharedGeo = true; wave.layers.set(LAYER_FX);
        wave.position.set(origin.x + dx * 1.35, origin.y + 0.98, origin.z + dz * 1.35);
        wave.rotation.set(Math.PI / 2 + (index === 3 ? 0.32 : 0.08), 0, -face);
        fx.spawnMesh(wave, { life: 0.32, disposeGeo: false, update: (_, k) => { wave.scale.setScalar(0.9 + k * 0.65); wave.material.opacity = 0.9 * (1 - k); } });
      }
      if (index === 3) {
        const gy = fx.groundH(target.x, target.z);
        spawnBloom(target.x, gy, target.z, 1.05, 0.44);
        fx.flashLight(target.x, gy + 1.2, target.z, 0xff467a, 5.8, 8, 0.32);
      }
    } else if (action === "q") {
      // Q《绯烟·分莲》：八米赤晶鎏金交剪双刃 + 前方立体血莲裂绽
      const mx = origin.x + dx * 2.8, mz = origin.z + dz * 2.8, my = fx.groundH(mx, mz);
      for (const s of [-1, 1]) {
        const scissor = new THREE.Mesh(getCrescentWaveGeo({ radius: 1.9, tube: 0.12 }), glowMat(s > 0 ? 0xff3668 : 0xffe078, 0.92));
        scissor.userData.sharedGeo = true; scissor.layers.set(LAYER_FX);
        scissor.position.set(origin.x + dx * 1.6, origin.y + 1.02, origin.z + dz * 1.6);
        scissor.rotation.set(0.28, face, s * 0.76);
        fx.spawnMesh(scissor, {
          life: 0.36, disposeGeo: false,
          update: (_, k) => {
            scissor.position.x = origin.x + dx * (1.6 + k * 4.6);
            scissor.position.z = origin.z + dz * (1.6 + k * 4.6);
            scissor.scale.setScalar(0.95 + k * 0.5);
            scissor.material.opacity = 0.92 * (1 - k);
          }
        });
      }
      spawnBloom(mx, my, mz, 1.18, 0.46);
    } else if (action === "e") {
      // E《血莲·涅槃》：阵心盛放巨型立体赤晶血玉红莲 + 噬魂血珠飞旋升腾
      const gy = fx.groundH(target.x, target.z);
      spawnBloom(target.x, gy, target.z, 1.92, 1.16);
      const ringMat = glowMat(0xffe07a, 0.84);
      const goldHalo = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.045, 6, 32), ringMat);
      goldHalo.rotation.x = Math.PI / 2; goldHalo.position.set(target.x, gy + 0.16, target.z);
      goldHalo.layers.set(LAYER_FX);
      fx.spawnMesh(goldHalo, {
        life: 1.14, disposeGeo: true,
        update: (_, k) => {
          goldHalo.rotation.z = k * 5.6;
          goldHalo.scale.setScalar(0.82 + Math.sin(k * Math.PI) * 0.42);
          ringMat.opacity = 0.84 * Math.min(1, (1 - k) * 2.5);
        }
      });
      fx.flashLight(target.x, gy + 1.6, target.z, 0xff3b6e, 7.5, 11, 0.65);
    }
  }
};
