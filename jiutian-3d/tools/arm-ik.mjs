// 调试：给定左手目标点（以及可选肘部目标），网格搜索肩 / 肘欧拉角（XYZ 顺序）。
// node tools/arm-ik.mjs shX shY shZ  hx hy hz  [ex ey ez]
import * as THREE from "three";
const a = process.argv.slice(2).map(Number);
const sh = new THREE.Vector3(a[0], a[1], a[2]), tgt = new THREE.Vector3(a[3], a[4], a[5]), elT = a.length >= 9 ? new THREE.Vector3(a[6], a[7], a[8]) : null;
const U = 0.21, F = 0.235, e1 = new THREE.Euler(), e2 = new THREE.Euler(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
const el = new THREE.Vector3(), hd = new THREE.Vector3();
let best = null;
for (let sx = -2.6; sx <= 1.2; sx += 0.05) for (let sz = -1.4; sz <= 0.8; sz += 0.05) {
  q1.setFromEuler(e1.set(sx, 0, sz)); el.set(0, -U, 0).applyQuaternion(q1).add(sh);
  const ce = elT ? el.distanceToSquared(elT) * 0.5 : 0;
  for (let ex = -2.4; ex <= 0.01; ex += 0.05) for (let ez = -0.6; ez <= 2.3; ez += 0.05) {
    q2.setFromEuler(e2.set(ex, 0, ez)); hd.set(0, -F, 0).applyQuaternion(q2).applyQuaternion(q1).add(el);
    const c = hd.distanceToSquared(tgt) + ce + 0.0004 * (Math.abs(ez) + Math.abs(sz));
    if (!best || c < best.c) best = { c, sx, sz, ex, ez, el: el.toArray(), hd: hd.toArray() };
  }
}
const f = (n) => n.toFixed(2);
console.log(`lsx ${f(best.sx)} lsz ${f(best.sz)} lex ${f(best.ex)} lez ${f(best.ez)}  | elbow ${best.el.map(f)} hand ${best.hd.map(f)} err ${Math.sqrt(best.c).toFixed(3)}`);
