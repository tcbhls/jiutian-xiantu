// 东海望潮镇：村落、栈桥、退潮古阶和浅海试炼。
// 南面（+z）是大海：浅滩可走，深水不可走（御剑可飞越）；北面是镇子与山崖。
import { THREE, VB, vcMat, glowMat, LAYER_FX } from "./gfx.js";
import { useEnv, rng, hash, lerp, clamp, sstep, vnoise, C, stall, house, lanternPost, hangLantern, barrel, crate, jar, pine, broad, rock, tuft, flower, terrainMesh } from "./kit.js";

const BOUNDS = { x0: -28, x1: 28, z0: -30, z1: 30 };
export const SEA = {
  SHORE: 6,                                   // 海岸线（z 大于此值开始入水）
  DOCK: { x: 7, z0: 4, z1: 22, w: 2.2, y: 0.25 },
  VILLAGE: { x0: -18, x1: 16, z0: -20, z1: 1 },
  LAND: { x: 7, z: 2.5 },                     // 御剑落脚点（栈桥口）
  REEF: { x: -10, z: 21, r: 4.5 },            // 灵礁（第三章秘境入口）
  WATER_Y: -0.45
};
const S_ = SEA;
const rectDist = (x, z, r) => Math.max(r.x0 - x, x - r.x1, r.z0 - z, z - r.z1);
const onDock = (x, z) => Math.abs(x - S_.DOCK.x) < S_.DOCK.w / 2 && z > S_.DOCK.z0 && z < S_.DOCK.z1;

export function terrainH(x, z) {
  let h = (vnoise(x * 0.1, z * 0.1 + 3) - 0.5) * 1.0 + (vnoise(x * 0.3 + 2, z * 0.3) - 0.5) * 0.25;
  h = lerp(h, 0.15, sstep(3, 0, rectDist(x, z, S_.VILLAGE)));
  const shore = S_.SHORE + Math.sin(x * 0.2) * 1.2;
  h = lerp(h, -1.6, sstep(shore - 1, shore + 5, z));                       // 沙滩缓缓入海
  h = lerp(h, 0.3, sstep(S_.REEF.r + 1, S_.REEF.r - 1, Math.hypot(x - S_.REEF.x, z - S_.REEF.z)) * 0.9);   // 灵礁露出水面
  // 东岸连通浅滩；试炼点与浅水怪群都必须可徒步抵达。
  const spit = Math.hypot((x - 20.5) / 5.6, (z - 11.8) / 10.8);
  h = lerp(h, .05 + .16 * Math.sin(z * 1.2), 1 - sstep(.72, 1.04, spit));
  const out = Math.max(BOUNDS.z0 + 5 - z, Math.abs(x) - (BOUNDS.x1 - 4), 0);
  h += out * out * 0.5;                                                    // 北、东、西三面山崖
  return h;
}
export function groundH(x, z) { return onDock(x, z) ? Math.max(S_.DOCK.y, terrainH(x, z)) : terrainH(x, z); }
function blocked(x, z, fly) { return !fly && terrainH(x, z) < S_.WATER_Y - 0.2 && !onDock(x, z); }

const circles = [], boxes = [];
const addCircle = (x, z, r) => circles.push({ x, z, r });

function groundColor(x, z) {
  const h = terrainH(x, z), n = hash(Math.floor(x * 2), Math.floor(z * 2));
  if (h > 3.2) { const band = Math.floor(h * 0.5 + vnoise(x * 0.4, z * 0.4) * 1.6); return [C.rock2, C.rock, C.rock3, 0x86807a][((band % 4) + 4) % 4]; }
  if (h < -0.2) return n < 0.5 ? 0xb8a878 : 0xa89868;                    // 水下沙
  const shore = S_.SHORE + Math.sin(x * 0.2) * 1.2;
  if (z > shore - 2.5) return n < 0.5 ? C.sand : 0xd8c898;                // 沙滩
  if (Math.hypot(x - S_.REEF.x, z - S_.REEF.z) < S_.REEF.r) return n < 0.5 ? 0x5a7a7a : 0x4a6a6e;
  if (rectDist(x, z, S_.VILLAGE) < 0) return (Math.abs(x - 0) < 1.6 || Math.abs(z + 9) < 1.4) ? (n < 0.5 ? C.stoneA : C.stoneB) : (n < 0.5 ? C.dirt : C.dirt2);
  const g = vnoise(x * 0.23, z * 0.23) + n * 0.35;
  return g < 0.45 ? C.grassD : g < 0.8 ? C.grassB : C.grassA;
}

export function buildSea(scene) {
  useEnv({ groundH, circles, boxes });
  const R = rng(20261209), town = new VB(), nature = new VB(), glow = new VB(), small = new VB(), lights = [];
  const W = { herbs: [], petals: [], smoke: [], motes: [], anim: [], labels: [] };
  scene.add(terrainMesh(BOUNDS.x0 - 9, BOUNDS.x1 + 9, BOUNDS.z0 - 9, BOUNDS.z1 + 12, 0.5, terrainH, groundColor));
  // 渔家与祠堂
  for (const [hx, hz, w, d, wall] of [[-12, -6, 4.6, 3.4, C.plaster2], [-5.5, -14, 4.4, 3.2, C.plaster], [7.6, -14.5, 5.2, 3.6, C.plaster], [12.4, -6.4, 4.2, 3.2, C.plaster2]]) { house(town, glow, hx, hz, w, d, { wallH: 2.1, windows: [1.2], doorX: -0.8, layers: 3, wall, roofA: 0x5a6a5a, roofB: 0x4a5a4a }); W.smoke.push([hx + 1, 4.2, hz - 0.6]); }
  house(town, glow, 0, -21, 7.4, 4.6, { wallH: 2.6, windows: [-2.2, 2.2], layers: 4, roofA: C.roofRedA, roofB: C.roofRedB });     // 海神祠
  W.labels.push({ x: 0, z: -18.5, y: 6, text: "海神祠" });
  // 晾网架、渔船、木箱
  for (const x of [-9, -6.5, -4]) { town.boxB(x, 0.1, 3.2, 0.1, 1.8, 0.1, C.woodD); town.box(x + 1.25, 1.6, 3.2, 2.5, 0.06, 0.06, C.woodD); town.box(x + 1.25, 1.2, 3.25, 2.3, 0.8, 0.02, 0x8a8a7a); addCircle(x, 3.2, 0.2); }
  for (const [bx, bz, ry] of [[-14, 7.5, 0.4], [14.5, 8.2, -0.5]]) { town.box(bx, -0.1, bz, 1.3, 0.4, 3.4, C.woodL, 0, ry, 0); town.box(bx, 0.1, bz, 1.1, 0.12, 3.0, C.wood, 0, ry, 0); }
  crate(town, 9.2, 2.2, 0.7, 0.3); barrel(town, 4.6, 2.8); barrel(town, 5.3, 3.4, 0.85); jar(town, -2.2, 1.6);
  stall(town, 10.5, .45, 0x239189);
  town.boxB(12, .1, 1.1, .07, 2.5, .07, C.woodD).box(12, 2, 1.2, .52, .92, .05, 0xeddb98);
  for (const [x, z, text] of [[10.5, 1.8, "晒网滩 · 卦摊"], [-16.5, -18.5, "北崖古道"], [20.5, 16.5, "怒潮礁"], [7, 21.2, "望潮渡 · 蓬莱扁舟"]]) {
    W.labels.push({ x, z, y: groundH(x,z) + 3.1, text });
  }
  for (let i = 0; i < 5; i++) {
    rock(nature, -19.4 + i * .9, -20.6 - .25 * (i % 2), 1.1, R);
    town.box(-10, .12 - i * .1, 21.8 + i * .52, 2.2, .13, .56, C.rock2);
  }
  town.boxB(-11.4, .02, 21, .47, 1.25, .33, 0x4c6a75);
  glow.box(-11.4, .8, 21.19, .06, .55, .04, 0x84eaff);
  // 渡船和怒潮礁沉船的外露舱板。
  for (const [x, z] of [[8.95, 21.2], [21.5, 18.9]]) {
    town.box(x, -.13, z, 1.52, .46, 3.8, C.woodD).box(x, .13, z, 1.34, .12, 3.56, C.woodL);
    for (const side of [-1, 1]) town.box(x + side * .72, .24, z, .13, .34, 3.78, C.wood);
  }
  town.boxB(8.95, .15, 21.6, .08, 2.7, .08, C.woodD).box(8.96, 1.88, 21.56, 1.6, 1.65, .06, C.paper);
  W.motes.push([20.5, .48, 16.5]);
  // 栈桥
  { const d = S_.DOCK; for (let z = d.z0; z < d.z1; z += 0.6) town.boxB(d.x, d.y - 0.12, z, d.w, 0.12, 0.55, Math.round(z / 0.6) % 2 ? C.woodL : C.wood);
    for (let z = d.z0 + 1; z < d.z1; z += 2.4) for (const sx of [-1, 1]) town.boxB(d.x + sx * (d.w / 2 - 0.08), -1.8, z, 0.18, 2.4, 0.18, C.woodD);
    lanternPost(town, glow, lights, d.x + 1.4, d.z1 - 0.6, 2.2); W.labels.push({ x: d.x, z: d.z0 + 1, y: 2.2, text: "望潮栈桥" }); }
  // 灵礁
  { const r = S_.REEF; for (let i = 0; i < 9; i++) { const an = i / 9 * 6.283, rr = r.r * (0.6 + R() * 0.5); rock(nature, r.x + Math.cos(an) * rr, r.z + Math.sin(an) * rr, 0.6 + R() * 0.8, R); }
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.45, 18), glowMat(0x7fe8ff, 0.7)); ring.rotation.x = -Math.PI / 2; ring.position.set(r.x, 0.42, r.z); ring.layers.set(LAYER_FX); scene.add(ring);
    W.anim.push((t) => { ring.rotation.z = t * 0.4; ring.material.opacity = 0.5 + Math.sin(t * 2) * 0.2; }); W.motes.push([r.x, 0.5, r.z]); W.labels.push({ x: r.x, z: r.z, y: 2.6, text: "灵礁" }); }
  for (const [lx, lz] of [[-3, -4], [3, -4], [-3, -11.5], [3, -11.5]]) lanternPost(town, glow, lights, lx, lz, 2.3);
  W.labels.push({ x: 0, z: 1, y: 3.2, text: "望潮镇" });
  // 植被
  for (let i = 0; i < 260; i++) { const x = lerp(BOUNDS.x0, BOUNDS.x1, R()), z = lerp(BOUNDS.z0, S_.SHORE - 3, R()); if (rectDist(x, z, S_.VILLAGE) < 1.5 || terrainH(x, z) > 5) continue; R() < 0.6 ? pine(nature, x, z, 0.9 + R() * 0.5, R) : broad(nature, x, z, 0.9 + R() * 0.4, R); }
  for (let i = 0; i < 500; i++) { const x = lerp(BOUNDS.x0, BOUNDS.x1, R()), z = lerp(BOUNDS.z0, S_.SHORE - 3, R()); if (rectDist(x, z, S_.VILLAGE) < 0.5) continue; R() < 0.8 ? tuft(small, x, z, R) : flower(small, x, z, R); }
  scene.add(town.mesh(), nature.mesh(), small.mesh(vcMat, false), new THREE.Mesh(glow.geo(), new THREE.MeshBasicMaterial({ vertexColors: true })));
  // 海面
  { const sea = new THREE.Mesh(new THREE.PlaneGeometry(200, 120, 1, 1), new THREE.ShaderMaterial({ uniforms: { t: { value: 0 } }, transparent: true, depthWrite: false,
      vertexShader: "varying vec3 wp; void main(){ vec4 w = modelMatrix * vec4(position,1.0); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: `uniform float t; varying vec3 wp; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
        void main(){ vec2 p = floor(vec2(wp.x * 2.0 - t * 0.6, wp.z * 2.0 + sin(wp.x * 0.3 + t) * 0.6)); float n = h(p);
          vec3 c = mix(vec3(0.14,0.38,0.52), vec3(0.2,0.48,0.6), step(0.5, n)); c = mix(c, vec3(0.85,0.95,1.0), step(0.965, h(floor(vec2(wp.x * 1.5 + t, wp.z * 3.0)))));
          gl_FragColor = vec4(c, 0.88); }` }));
    sea.rotation.x = -Math.PI / 2; sea.position.set(0, S_.WATER_Y, 60); sea.layers.set(LAYER_FX); scene.add(sea); W.anim.push((t) => { sea.material.uniforms.t.value = t; }); }
  // 灯光
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.5); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536);
  const sc = sun.shadow.camera; sc.left = -24; sc.right = 24; sc.top = 24; sc.bottom = -24; sc.near = 1; sc.far = 120; sun.shadow.bias = -0.002; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target); W.hemi = new THREE.HemisphereLight(0xd0e4ff, 0x8a8068, 1.55); scene.add(W.hemi);
  W.sun = sun; W.sunDir = new THREE.Vector3(-0.5, 0.6, 0.5).normalize();
  W.lamps = lights.map(([x, y, z]) => { const p = new THREE.PointLight(0xffa64a, 4.2, 6.5, 1.8); p.position.set(x, y, z); return p; }); W.lamps.slice(0, 6).forEach((p) => scene.add(p));
  W.altar = { x: 0, z: -17.6, r: 1 };          // 海神祠前可打坐（第三章结丹之地）
  W.portals = [{ x: 7, z: 21.2, r: 1.8, to: "penglai", text: "乘舟渡海 · 蓬莱", needFlag: "penglaiOpen", deny: "先夜探灵礁，携铁钎回禀守祠人" }, { x: S_.REEF.x, z: S_.REEF.z, r: 1.9, dungeon: "tide", text: "进入黑潮秘境" }];     // 灵礁四面是深水，要御剑过去
  return W;
}
export function zoneOf(x, z) {
  if (Math.hypot(x - S_.REEF.x, z - S_.REEF.z) < S_.REEF.r + 1) return "灵礁";
  if (Math.hypot(x - 20.5, z - 16.5) < 5) return "怒潮礁";
  if (onDock(x, z)) return "望潮栈桥";
  if (z > S_.SHORE - 3) return "东海之滨";
  if (z < -17) return "海神祠";
  return "望潮镇";
}
export const seaMap = {
  id: "sea", name: "东海 · 望潮镇", sky: 0xc8dcec, bounds: BOUNDS, circles, boxes, calm: ["望潮镇", "海神祠", "望潮栈桥", "东海之滨"],
  groundH, zoneOf, blocked,
  spawn: { x: 0, z: -15, face: Math.PI }, arrive: { x: S_.LAND.x, z: S_.LAND.z, face: Math.PI },
  build() { const g = new THREE.Group(); const W = buildSea(g); W.group = g; return W; }
};
