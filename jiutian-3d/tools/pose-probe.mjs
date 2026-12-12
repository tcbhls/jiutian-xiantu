// 调试：打印角色待机时肩、肘、手的世界坐标（node tools/pose-probe.mjs lsn swl ...）
import { makeHumanoid, animateHumanoid } from "../src/actors.js";
import * as THREE from "three";
const v = new THREE.Vector3();
const s = (o, x = 0, y = 0, z = 0) => { v.set(x, y, z); o.localToWorld(v); return v.toArray().map((n) => n.toFixed(2)).join(","); };
for (const k of process.argv.slice(2)) {
  const a = makeHumanoid(k);
  animateHumanoid(a, 0.016, { speed: 0 });
  a.root.updateMatrixWorld(true);
  console.log(k.padEnd(7), "L: sh", s(a.armL), " el", s(a.foreL), " hand", s(a.foreL, 0, -0.235, 0), " | R: sh", s(a.armR), " el", s(a.foreR), " hand", s(a.foreR, 0, -0.235, 0));
}
