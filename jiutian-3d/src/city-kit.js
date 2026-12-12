// 三城共用骨架：只注册地图描述，首次入城才分配地形、静态网格与灯光。
import { THREE, VB, LAYER_FX, glowMat } from "./gfx.js";
import { useEnv, terrainMesh, rng, C } from "./kit.js";

export function cityMap(config, paint) {
  const { bounds, groundH, spawn, color, seed } = config;
  const circles = [], boxes = [];
  function build() {
    useEnv({ groundH, circles, boxes });
    const group = new THREE.Group(), R = rng(seed);
    const W = { group, anim: [], labels: [], smoke: [], motes: [], petals: [], lamps: [], herbs: [] };
    const stone = new VB(), glow = new VB(), lights = [];
    const label = (x, z, text, h = 3) => W.labels.push({ x, z, y: groundH(x,z) + h, text });
    const obstacle = (x, z, w, d) => boxes.push({ x0:x-w/2, x1:x+w/2, z0:z-d/2, z1:z+d/2 });
    const circle = (x, z, r) => circles.push({ x, z, r });
    const { x0,x1,z0,z1 } = bounds;
    group.add(terrainMesh(x0-10,x1+10,z0-10,z1+10,1,groundH,color));
    paint({ W, group, R, stone, glow, label, obstacle, circle, lights });
    group.add(stone.mesh(), new THREE.Mesh(glow.geo(), new THREE.MeshBasicMaterial({ vertexColors:true })));
    W.sun = new THREE.DirectionalLight(0xffefd6, 2.4);
    W.sunDir = new THREE.Vector3(-.45,.82,.45).normalize();
    W.hemi = new THREE.HemisphereLight(0xd5e8ff,config.bounce,1.5);
    group.add(W.sun,W.sun.target,W.hemi);
    for (const [x,y,z,tint = 0xffbb71] of lights.slice(0,4)) {
      const lamp = new THREE.PointLight(tint,4,7,1.8);
      lamp.position.set(x,y,z); group.add(lamp); W.lamps.push(lamp);
    }
    return W;
  }
  return { ...config, circles, boxes, arrive:spawn, build };
}

// 地标光环不参与法线描边，根组卸载时一并释放。
export function halo(group, x, y, z, r, color, width = .08, opacity = .65) {
  const disc = new THREE.Mesh(new THREE.RingGeometry(r-width,r,48), glowMat(color, opacity));
  disc.rotation.x = -Math.PI/2; disc.position.set(x,y,z);
  disc.layers.set(LAYER_FX); group.add(disc);
  return disc;
}

// 祭坛、坊门和战场的铭纹：刻度按切线排布，可叠加不同口径。
export function dial(vb, x,y,z,r,n,color,width=.12,depth=.28) {
  for (let i=0; i<n; i++) {
    const a = i*Math.PI*2/n;
    vb.box(x+r*Math.sin(a),y,z+r*Math.cos(a),width,.045,depth,color,0,a);
  }
}

export function bridge(stone, glow, x, z, w, d, iron = false) {
  const rail = iron ? 0x503436 : 0xd9ddcd, trim = iron ? 0xeb7a38 : C.gold;
  stone.box(x,-.22,z,w,.44,d,iron ? 0x402d2c : 0x979e9c);
  for (let k=0;k<d;k++) {
    const zz = z - d*.5+k+.5;
    stone.box(x,-.031,zz,w,.11,.96,iron ? 0x584242 : 0xe4e1cc);
  }
  for (const side of [-1,1]) {
    const xx = x + side*(w*.5-.09);
    stone.box(xx,.64,z,.14,.12,d,rail).box(xx,.31,z,.11,.08,d,rail);
    for (let k=-d*.5;k<=d*.5;k+=d/4) {
      stone.boxB(xx,-.2,z+k,.2,1.15,.2,rail).box(xx,.85,z+k,.28,.12,.28,trim);
      glow.blob(xx,1.02,z+k,.12,iron ? 0xff8b35 : 0xb6fffa);
    }
  }
}
