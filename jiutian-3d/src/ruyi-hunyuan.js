// 金猿战影采用 Blender 5.3 精雕的 3D 赤金战猿毫毛分身虚影共享几何（m.name = "ruyi_hunyuan_ape"）。
// 每次施放的透明材质、姿态和生命周期由特效池独立回收，保证 0 内存泄漏。
import { THREE, LAYER_FX, glowMat } from "./gfx.js";
import { getCh4MeshGeo } from "./ch4-meshes.js";
import { dist, point, repeat, strip, within } from "./combat-shapes.js";

const fire = { element: "fire" };
function apeShape() {
  return getCh4MeshGeo("hunyuanApe", false);
}

function shadow(G, src, face, life, giant) {
  const mat = glowMat(0xffffff, .84); mat.vertexColors = true;
  const m = new THREE.Mesh(apeShape(), mat);
  m.name = "ruyi_hunyuan_ape";
  m.layers.set(LAYER_FX);
  const h = G.groundH(src.x, src.z);
  m.position.set(src.x, h, src.z); m.rotation.y = face;
  m.scale.setScalar(giant ? 1.42 : 1.04);
  G.fx.spawnMesh(m, {
    life, sharedGeo: true,
    update: (_, k) => {
      const turn = Math.min(k * 2.4, 1);
      m.rotation.y = face + (giant ? .36 : 1.85) * (turn - .5);
      m.position.y = h + (giant ? .38 : .18) * Math.sin(Math.PI * turn);
      m.rotation.x = giant ? -.34 + turn * .58 : .15;
      mat.opacity = .86 * Math.min(1, (1 - k) * 2.1);
    }
  });
}

export function apeStrike(G, face, last) {
  const src = point(G.P, 1.45, face + (last ? -1 : 1) * Math.PI / 2);
  shadow(G, src, face, .42, false);
  G.fx.slashArc(src.x, G.groundH(src.x, src.z), src.z, face, { palette: "fire", radius: 3.45, arc: 3.85, life: .32 });
}

export function flameLane(G, len, dealHit) {
  const origin = point(G.P), face = G.P.face, y = G.P.y;
  repeat(G, 6, .5, (i) => {
    if (i % 2 === 0) G.fx.moltenSlash(origin.x, y, origin.z, face, { length: len, life: 1 });
    for (const f of strip(G, origin, face, len, 1.25)) dealHit(f, .36, 0, 0, 0, true, 0, fire);
  }, .18);
}

export function apeArray(G, { dealHit, breakWind }, giantRod) {
  const { P, fx, sfx } = G;
  const target = G.EQ.nearestFoe(8), c = target ? point(target) : point(P, 3);
  const y = G.groundH(c.x, c.z), face = P.face;
  P.castT = .58; P.combat = 4;
  sfx.cast(); fx.runeCircle(c.x, y + .06, c.z, 4.8, 1.2, { palette: "fire" });
  for (let i = 0; i < 3; i++) {
    const dir = face + (i * 2 * Math.PI) / 3, b = point(c, -4.6, dir);
    shadow(G, b, dir, .74, true);
    giantRod(G, { x: b.x, y: G.groundH(b.x, b.z) + 1.35, z: b.z, face: dir, len: 5.8, radius: .3, stage: 5, mode: "slam", life: .52 });
  }
  repeat(G, 5, .19, (i) => {
    if (!i) {
      sfx.boom(); G.gfx.shake = Math.max(G.gfx.shake, .55);
      fx.bossLeapSlam(c.x, y, c.z, 4.8, "fire");
      G.ui.float("千钧棒阵", { x: c.x, y: y + 2.1, z: c.z }, "crit");
    }
    const b = point(c, i ? 1.55 : 0, face + (i * Math.PI) / 2), radius = i ? 3.8 : 4.8;
    fx.abyssEruption(b.x, G.groundH(b.x, b.z), b.z, radius);
    for (const f of within(G, b, radius)) {
      const d = dist(c, f) || 1;
      if (!i) {
        f.brk = Math.max(6, f.brk || 0); breakWind(f, "千钧", 1.25);
        f.stun = Math.max(f.stun, f.d.boss ? .6 : 1.25);
      }
      dealHit(f, i ? .93 : 4.65, (f.x - c.x) / d, (f.z - c.z) / d, i === 4 ? 8 : .6, true, 0, fire);
    }
  }, .208);
}
