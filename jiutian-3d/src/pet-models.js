// 灵兽模型：狐 / 虎 / 豹沿用四足骨架（actors.js 的 makeWolf 变体），青鸾、玄龟、噬金虫、鲲鹏幼崽单独建模。
// 统一返回 { root, scale, animate(dt, st) }，st = { speed 0..1, attack 0..1, fly }。进化阶段越高体型越大。
import { THREE, VB, makeActorMat, glowMat, LAYER_FX } from "./gfx.js";
import { makeWolf, animateWolf } from "./actors.js";

function joint(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
function part(vb, mat, parent, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(vb.geo(), mat); m.castShadow = true; const g = joint(parent, x, y, z); g.add(m); return g; }
function shadowDisc(root, r) { const s = new THREE.Mesh(new THREE.CircleGeometry(r, 10), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.25, depthWrite: false })); s.rotation.x = -Math.PI / 2; s.position.y = 0.03; s.layers.set(LAYER_FX); root.add(s); return s; }

/** 青鸾雏鸟：圆身、长尾羽，悬停扑翅 */
function makeLuan() {
  const mat = makeActorMat(), root = new THREE.Group(), body = joint(root, 0, 0.9, 0);
  part(new VB().blob(0, 0, 0, 0.2, 0x4ab8a8, 1.0).blob(0, -0.04, 0.1, 0.13, 0xd8f4e8, 0.9).box(0, 0.05, 0.2, 0.06, 0.04, 0.1, 0xe9b949).box(-0.07, 0.08, 0.16, 0.04, 0.04, 0.01, 0x1c1816).box(0.07, 0.08, 0.16, 0.04, 0.04, 0.01, 0x1c1816)
    .box(0, 0.2, -0.02, 0.03, 0.12, 0.08, 0x2f8a7a, -0.4).box(0, -0.02, -0.34, 0.12, 0.03, 0.36, 0x2f8a7a, 0.2).box(0, -0.04, -0.5, 0.16, 0.02, 0.12, 0xe9b949, 0.2), mat, body);
  const wl = joint(body, -0.16, 0.04, 0), wr = joint(body, 0.16, 0.04, 0);
  part(new VB().box(-0.18, 0, -0.02, 0.36, 0.03, 0.18, 0x3aa898).box(-0.32, 0, -0.06, 0.12, 0.02, 0.14, 0x2f8a7a), mat, wl); part(new VB().box(0.18, 0, -0.02, 0.36, 0.03, 0.18, 0x3aa898).box(0.32, 0, -0.06, 0.12, 0.02, 0.14, 0x2f8a7a), mat, wr);
  shadowDisc(root, 0.22); let t = Math.random() * 6;
  return { root, scale: 1, animate(dt, st) { t += dt; const f = Math.sin(t * (10 + (st.speed || 0) * 6)); wl.rotation.z = 0.2 + f * 0.7; wr.rotation.z = -0.2 - f * 0.7; body.position.y = 0.9 + Math.sin(t * 3) * 0.08; body.rotation.x = (st.speed || 0) * 0.25; } };
}
/** 玄龟：龟壳、缓步 */
function makeTurtle() {
  const mat = makeActorMat(), root = new THREE.Group(), body = joint(root, 0, 0.16, 0);
  part(new VB().cyl(0, 0.08, 0, 0.24, 0.3, 0.18, 0x3a5a4a, 8).cyl(0, 0.2, 0, 0.14, 0.24, 0.1, 0x2a4a3a, 8).box(0, 0.25, 0, 0.12, 0.02, 0.12, 0xcaa23a).cyl(0, -0.02, 0, 0.3, 0.3, 0.04, 0x8a9a6a, 8), mat, body);
  const head = part(new VB().box(0, 0.02, 0.06, 0.12, 0.1, 0.14, 0x7a8a5a).box(-0.04, 0.05, 0.13, 0.03, 0.03, 0.01, 0x1c1816).box(0.04, 0.05, 0.13, 0.03, 0.03, 0.01, 0x1c1816), mat, body, 0, 0.02, 0.28);
  const legs = [[-0.2, 0.15], [0.2, 0.15], [-0.2, -0.15], [0.2, -0.15]].map(([x, z]) => part(new VB().box(0, -0.06, 0, 0.09, 0.12, 0.1, 0x7a8a5a), mat, body, x, 0, z));
  shadowDisc(root, 0.3); let t = Math.random() * 6;
  return { root, scale: 1, animate(dt, st) { t += dt * (1 + (st.speed || 0) * 3); const s = Math.sin(t * 5) * 0.5 * (st.speed || 0); legs[0].rotation.x = legs[3].rotation.x = s; legs[1].rotation.x = legs[2].rotation.x = -s; head.position.z = 0.28 + Math.sin(t * 1.3) * 0.02 + (st.attack || 0) * 0.08; } };
}
/** 噬金虫：金甲小虫，贴地飞行 */
function makeBeetle() {
  const mat = makeActorMat(), root = new THREE.Group(), body = joint(root, 0, 0.5, 0);
  part(new VB().blob(0, 0, 0, 0.14, 0xd8a838, 1.1).blob(0, 0, 0.13, 0.08, 0x8a6a28, 0.9).box(-0.05, 0.02, 0.2, 0.02, 0.02, 0.08, 0x3a2a20, 0.3).box(0.05, 0.02, 0.2, 0.02, 0.02, 0.08, 0x3a2a20, 0.3)
    .box(0, 0.08, -0.02, 0.02, 0.04, 0.2, 0x8a6a28), mat, body);
  const wl = joint(body, -0.05, 0.1, 0), wr = joint(body, 0.05, 0.1, 0);
  const wing = (s) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.12), glowMat(0xfff0b0, 0.5)); m.position.x = s * 0.11; m.rotation.x = -Math.PI / 2; m.layers.set(LAYER_FX); return m; };
  wl.add(wing(-1)); wr.add(wing(1));
  shadowDisc(root, 0.14); let t = Math.random() * 6;
  return { root, scale: 1, animate(dt, st) { t += dt; const f = Math.sin(t * 40); wl.rotation.z = 0.3 + f * 0.5; wr.rotation.z = -0.3 - f * 0.5; body.position.y = 0.5 + Math.sin(t * 4) * 0.06 + (st.attack || 0) * -0.2; } };
}
/** 鲲鹏幼崽（第三章）：鱼身鸟翼的小鲲，悬浮 */
function makeKun() {
  const mat = makeActorMat(), root = new THREE.Group(), body = joint(root, 0, 0.95, 0);
  part(new VB().blob(0, 0, 0, 0.26, 0x3a6a9a, 0.8).blob(0, -0.06, 0.04, 0.2, 0xd8e8f4, 0.6).box(-0.1, 0.06, 0.22, 0.05, 0.05, 0.01, 0x1c1816).box(0.1, 0.06, 0.22, 0.05, 0.05, 0.01, 0x1c1816)
    .box(0, 0.0, -0.32, 0.06, 0.16, 0.2, 0x2a5a8a).box(0, 0.06, -0.44, 0.04, 0.24, 0.1, 0x2a5a8a, 0.4).box(0, 0.22, 0, 0.04, 0.12, 0.16, 0x2a5a8a, -0.3), mat, body);
  const wl = joint(body, -0.22, 0.04, 0), wr = joint(body, 0.22, 0.04, 0);
  part(new VB().box(-0.24, 0, 0, 0.48, 0.03, 0.22, 0x5a8ab8).box(-0.44, 0, -0.06, 0.14, 0.02, 0.16, 0xe8f0f8), mat, wl); part(new VB().box(0.24, 0, 0, 0.48, 0.03, 0.22, 0x5a8ab8).box(0.44, 0, -0.06, 0.14, 0.02, 0.16, 0xe8f0f8), mat, wr);
  shadowDisc(root, 0.3); let t = Math.random() * 6;
  return { root, scale: 1, animate(dt, st) { t += dt; const f = Math.sin(t * 5); wl.rotation.z = 0.15 + f * 0.45; wr.rotation.z = -0.15 - f * 0.45; body.position.y = 0.95 + Math.sin(t * 2) * 0.1; body.rotation.z = Math.sin(t * 1.3) * 0.08; } };
}
/** 四足灵兽：包装 makeWolf 的变体 */
function makeQuadPet(v) {
  const a = makeWolf(v);
  return { root: a.root, scale: a.scale, animate(dt, st) { animateWolf(a, dt, { speed: st.speed || 0, attack: st.attack ? { t: st.attack } : null }); } };
}
export function makePetModel(sp, stage = 0) {
  const m = sp === "luan" ? makeLuan() : sp === "turtle" ? makeTurtle() : sp === "beetle" ? makeBeetle() : sp === "kun" ? makeKun() : makeQuadPet(sp === "fox" ? "fox" : sp === "tiger" ? "tiger" : "leopard");
  m.root.scale.setScalar(1 + stage * 0.3);
  return m;
}
