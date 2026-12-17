// 在 jiutian-3d 运行 node build.mjs 后：
// node tools/v23-capture.mjs [--all | --only=AB] [--out=docs/v23-proof] [--flow=原图目录] [--fps]
// A 的四向来自验收图 1 对应的 armor_bihai，不是旧版 hero.png。没有本机原图时取仓库验收图上排。
// 浏览器内逐格读取游戏 WebGL 画布，不改纹理、骨架、材质或后处理；A/C 仅隔离角色、切换背景和机位。
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { withGame } from "./browser-harness.mjs";

const base = fileURLToPath(new URL("../", import.meta.url));
const option = (key, fallback) => process.argv.find(a => a.startsWith("--" + key + "="))?.slice(key.length + 3) || fallback;
const out = path.resolve(option("out", path.join(base, "docs/v23-proof")));
const boards = option("only", process.argv.includes("--all") ? "ABCDE" : "AB").toUpperCase();
if (!/^[ABCDE]+$/.test(boards)) throw Error("请选择 --only=AB 或 --only=CDE");
const flow = option("flow", path.join(os.tmpdir(), "jt_flow_2k/views/armor_bihai"));
const dataURL = f => "data:image/" + (f.endsWith(".png") ? "png" : "jpeg") + ";base64," + fs.readFileSync(f, "base64");
const tri = ["front", "back", "side"].map(n => path.join(flow, n + ".png"));
const refs = boards.includes("A") ? tri.every(f => fs.existsSync(f)) ? tri.map(dataURL)
  : [dataURL(path.join(base, "docs/v23-audit/01_flow_vs_3d_hero.jpg"))] : [];
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
if (!process.env.CHROME_PATH && fs.existsSync(chrome)) process.env.CHROME_PATH = chrome;

async function init() {
  const j = window.__jt, g = j.gfx, T = j.THREE, actors = j.actors;
  const tpl = await j.loadRigTemplate();
  const s = j.newSave();
  Object.assign(s, { time: 2, realm: 9, clock: 420 * .36, ruyi: 3 });
  await j.begin(s);
  j.paused = true;
  j.sim(.45);
  if (!j.hero.rig?.ready) throw Error("GLB 主角未就绪");
  const gear = { ...j.S.eq };
  const origin = j.hero.root.position.clone();
  const forward = g.cam.getWorldDirection(new T.Vector3()).negate();
  const yaw = Math.atan2(forward.x, forward.z);
  const studio = new T.Scene();
  studio.background = new T.Color(0x818e9f);
  const camera = g.cam.clone(), world = g.scene;
  const step = 1 / 60, quarter = Math.PI / 2;
  const run = (h, n, state = {}) => {
    for (let i = 0; i < n; i++) (h.kind === "wolf" ? actors.animateWolf : actors.animateHumanoid)(h, step, state);
  };
  function wear(id) {
    const set = j.ARMOR.ARMOR_SETS[id];
    Object.assign(j.S.eq, gear);
    for (const k of Object.keys(j.S.eq)) if (!(k in gear)) delete j.S.eq[k];
    for (const item of [...set.pieces, set.weapon]) {
      j.grantGear(j.S, item, false);
      j.S.eq[j.EQUIP[item].slot] = item;
    }
    j.onEquipChange();
    j.hero.root.position.copy(origin);
    j.hero.t = j.hero.clock = .9; // 统一装备初始时间，避免随机法宝轨迹使每次取景都不同。
    run(j.hero, 48);
    return j.hero;
  }

  // 对蒙皮后的真实顶点取景，避免按旧包身高裁掉长翎、兵刃。平视四向始终同一比例。
  function render(ctx, h, angle, pitch, isolate, minHeight = 0) {
    if (!h.rig?.ready || !h.rig.meshes.length) throw Error("无可拍摄蒙皮网格：" + h.kind);
    const root = h.root, parent = root.parent, hidden = [], original = g.cam;
    const w = ctx.canvas.width, ht = ctx.canvas.height, v = new T.Vector3();
    const aspect = w / ht;
    if (isolate) {
      studio.add(root);
      root.traverseVisible(o => {
        if (o.isMesh && !o.userData.rigMesh && !(o.userData.isAnimeOutline && o.parent?.userData.rigMesh)) {
          hidden.push(o); o.visible = false;
        }
      });
      g.scene = studio;
    }
    root.rotation.y = yaw + angle;
    root.updateMatrixWorld(true);
    const cp = Math.cos(pitch);
    camera.position.set(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp).multiplyScalar(60).add(root.position);
    camera.up.set(-Math.sin(yaw) * Math.sin(pitch), cp, -Math.cos(yaw) * Math.sin(pitch));
    camera.lookAt(root.position);
    camera.updateMatrixWorld();
    const bounds = new T.Box3();
    root.traverseVisible(o => {
      if (!o.isMesh || !o.layers.isEnabled(0) || o.material.transparent || o.userData.isSilhouette) return;
      const m = new T.Matrix4().multiplyMatrices(camera.matrixWorldInverse, o.matrixWorld);
      for (let i = 0; i < o.geometry.attributes.position.count; i++)
        bounds.expandByPoint(o.getVertexPosition(i, v).applyMatrix4(m));
    });
    if (bounds.isEmpty()) throw Error("取景失败：" + h.kind);
    const size = bounds.getSize(v);
    const hh = .5 * Math.max(minHeight, size.y * 1.16, size.x * 1.14 / aspect);
    const center = bounds.getCenter(v);
    camera.translateX(center.x); camera.translateY(center.y);
    const hw = hh * aspect;
    // 平视近拍时，城门屋顶在镜头和角色之间；把近裁面移至角色前方 3m，保留整个角色和地面。
    Object.assign(camera, { left: -hw, right: hw, bottom: -hh, top: hh, near: pitch < .55 ? 57 : original.near });
    camera.updateProjectionMatrix();
    const sub = g.sub.clone();
    g.sub.set(0, 0); g.cam = camera;
    try {
      g.render();
      ctx.drawImage(g.canvas, 0, 0, w, ht);
    } finally {
      g.cam = original; g.scene = world; g.sub.copy(sub);
      if (isolate) {
        root.removeFromParent(); parent?.add(root);
        for (const o of hidden) o.visible = true;
      }
    }
  }

  // 每格通过原本的 gfx.render() 绘制，导出的 PNG 只拼版和标注。
  const canvas = (width, height) => {
    const el = document.createElement("canvas"); Object.assign(el, { width, height });
    const ctx = el.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    return ctx;
  };
  function board(cols, rows, w, ht) {
    const head = 32, c = canvas(cols * w, rows * (ht + head)), cell = canvas(w, ht);
    c.fillStyle = "#171d29"; c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    c.font = '600 15px "Segoe UI", sans-serif';
    const tile = (x, y, label, fn, ink = "#88e5d7") => {
      const t = y * (ht + head);
      c.fillStyle = ink; c.fillText(label, x * w + 13, t + 22);
      fn(cell); c.drawImage(cell.canvas, x * w, t + head);
    };
    const shot = (x, y, label, h, a, p, model = false, span = 0) =>
      tile(x, y, label, ctx => render(ctx, h, a, p * Math.PI / 180, model, span));
    return { shot, tile, toPNG: () => c.canvas.toDataURL().split(",")[1] };
  }
  const turn = [["FRONT", 0], ["BACK", Math.PI], ["RIGHT", quarter], ["LEFT", -quarter], ["3/4", .72, 16], ["TOP", 0, 90]];
  async function A(sources) {
    const refs = await Promise.all(sources.map(async src => {
      const img = new Image(); img.src = src; await img.decode(); return img;
    }));
    const b = board(6, 2, 360, 456), h = j.hero;
    run(h, 40);
    for (let i = 0; i < 4; i++) b.tile(i, 0, "FLOW   /   " + turn[i][0] + (i === 3 ? "   (mirror)" : ""), ctx => {
      ctx.fillStyle = "#2e343f"; ctx.fillRect(0, 0, 360, 456);
      if (refs.length === 1) ctx.drawImage(refs[0], 6 + i * 168.5, 80, 168, 168, -18, 30, 396, 396);
      else {
        ctx.save();
        if (i === 3) { ctx.translate(360, 0); ctx.scale(-1, 1); }
        ctx.drawImage(refs[Math.min(i, 2)], -66, -18, 492, 492); ctx.restore();
      }
    }, "#f1ce82");
    turn.forEach(([tag, a, p = 0], i) => b.shot(i, 1, "3D   /   " + tag, h, a, p, true, i < 5 ? 1.72 : 0));
    return b.toPNG();
  }
  const armorViews = [["FRONT", 0, 10], ["3/4", .94, 45], ["BACK", Math.PI, 19], ["ARMED", -.72, 32]];
  function B() {
    const b = board(4, 4, 448, 424), h = j.hero;
    run(h, 50);
    [0, 2, 1, 3].forEach((idx, i) => b.shot(i, 0, "HERO   /   45°   " + turn[idx][0], h, turn[idx][1], 45, false, 1.88));

    // 固定 3.9 m/s 对应 1x 原速（不直接改骨骼）。第二行采四个步态，第三行采持剑跑四个相邻帧。
    const stride = h.rig.actions.Run, length = Math.round(stride.getClip().duration * 60);
    const phases = [2, 12, 18, 30].map(f => Math.round(f * length / 36));
    const frames = [0, 1, 2, 3].map(f => Math.round(length * 7 / 36) + f);
    const poses = [];
    for (const armed of [false, true]) {
      const seq = armed ? frames : phases, a = armed ? -1.11 : 1.53;
      const d = new T.Vector3(Math.sin(yaw + a), 0, Math.cos(yaw + a)).multiplyScalar(3.9 * step);
      h.root.position.copy(origin).addScaledVector(d, -60 - seq[1]);
      h.root.rotation.y = yaw + a;
      for (let f = 0; f < 60; f++) {
        h.root.position.add(d);
        run(h, 1, { speed: 3.9 / 5.3, armed });
      }
      // 用真实摇杆、角色移动和地面任务指引推进曝光帧，而不是只平移网格。
      Object.assign(j.P, { x: h.root.position.x, z: h.root.position.z, vx: d.x / step, vz: d.z / step,
        face: yaw + a, combat: armed ? 2 : 0 });
      j.input.mx = Math.sin(a) * 3.9 / 5.3;
      j.input.mz = Math.cos(a) * 3.9 / 5.3;
      stride.time = 0;
      for (let f = 1; f <= seq[3]; f++) {
        j.tick(step, false);
        if (!seq.includes(f)) continue;
        const sample = Math.round(stride.time * 60);
        b.shot(seq.indexOf(f), armed ? 2 : 1, (armed ? "DRAWN" : "RUN") + "   /   F" + sample + "   ·   1/60 s", h, a, armed ? 13 : 18, false, armed ? 2.16 : 1.86);
        const { FootL, FootR } = h.rig.bones;
        const frustum = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        let weapon = false;
        h.weapon?.traverseVisible(o => {
          if (o.isMesh && o.layers.isEnabled(0) && o.material.visible && frustum.intersectsObject(o)) weapon = true;
        });
        const feet = [FootL, FootR].map(b => {
          const pos = h.root.worldToLocal(b.getWorldPosition(new T.Vector3()));
          return [Math.round(pos.y * 1000), Math.round(pos.z * 1000)];
        });
        poses.push({ sample, armed, weapon, feetYZmm: feet });
        if (sample !== f || armed !== weapon || stride.getEffectiveWeight() < .95)
          throw Error("未捕获目标跑步帧或武器状态：" + JSON.stringify(poses.at(-1)));
      }
    }
    if (new Set(poses.slice(-4).map(p => JSON.stringify(p.feetYZmm))).size !== 4) throw Error("持剑跑相邻帧脚踝没有持续位移");
    j.input.mx = j.input.mz = 0;
    Object.assign(j.P, { x: origin.x, z: origin.z, vx: 0, vz: 0, combat: 0 });
    j.sim(.7); // 再入待机，待脚下扬尘落定。
    const suit = wear("set_dasheng");
    armorViews.forEach(([tag, a, p], i) => {
      if (i === 3) run(suit, 42, { armed: true });
      b.shot(i, 3, "DASHENG   /   " + tag, suit, a, p);
    });
    window.v23.log = { poses, dasheng: suit.rig.sel.parts };
    return b.toPNG();
  }
  async function gallery(kinds) {
    if (kinds.includes("wolf")) await j.loadRigTemplate("./models/rig-beast.glb");
    const b = board(6, Math.ceil(kinds.length / 2), 284, 324);
    kinds.forEach((kind, i) => {
      const actor = kind === "wolf" ? actors.makeWolf() : actors.makeHumanoid(kind);
      actor.t = actor.clock = 0;
      run(actor, 45);
      for (const [k, tag, angle, p] of [[0, "FRONT", 0, 0], [1, "SIDE", quarter, 0], [2, "45°", .85, 45]])
        b.shot(i % 2 * 3 + k, Math.floor(i / 2), kind + "   /   " + tag, actor, angle, p, true);
    });
    return b.toPNG();
  }
  function D() {
    const b = board(4, 8, 366, 356);
    Object.keys(j.ARMOR.ARMOR_SETS).forEach((id, row) => {
      const h = wear(id);
      armorViews.forEach(([tag, a, p], i) => {
        if (i === 3) run(h, 42, { armed: true });
        b.shot(i, row, id.slice(4).toUpperCase() + "   /   " + tag, h, a, p);
      });
    });
    return b.toPNG();
  }
  const C = () => gallery(["hero", "wxz", "wts", "han", "zdc", "swl", "zzs", "sxc", "wth", "hss", "gqh", "jsh", "puppet", "wolf"]);
  const E = () => gallery(["archer", "ay", "bandit", "blood_lord", "boss", "hsl", "jxm", "lsn", "qx", "siren_gen", "sm", "ycs", "ysr", "zfy"]);
  window.v23 = { A, B, C, D, E };
  return { ua: navigator.userAgent, parts: j.hero.rig.sel.parts, bones: Object.keys(tpl.rest).length,
    clips: Object.keys(tpl.clips), slots: Object.keys(tpl.partMap).length, hero: gear };
}

// 独立测量完整游戏循环的 RAF 间隔，不把 60Hz 采样率当成实测帧率。
async function fps() {
  const j = window.__jt, times = [], { x, z, face } = j.P;
  let distance = 0, px = x, pz = z;
  j.input.mx = 1; j.paused = false;
  for (let i = 0; i < 150; i++) {
    const now = await new Promise(requestAnimationFrame);
    if (j.P.x > x + 1.2) j.input.mx = -1;
    if (j.P.x < x - 1.2) j.input.mx = 1;
    if (i >= 29) times.push(now);
    if (i >= 30) distance += Math.hypot(j.P.x - px, j.P.z - pz);
    px = j.P.x; pz = j.P.z;
  }
  j.paused = true; j.input.mx = 0;
  Object.assign(j.P, { x, z, face, vx: 0, vz: 0 });
  j.sim(.9);
  const dt = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b);
  return { scene: j.mapId, viewport: [j.gfx.canvas.width, j.gfx.canvas.height], samples: dt.length, meters: +distance.toFixed(2),
    fps: +(1000 * dt.length / (times.at(-1) - times[0])).toFixed(2), p95ms: +dt[Math.ceil(dt.length * .95) - 1].toFixed(2) };
}

await withGame(async ({ evalJS, errors, cdp }) => {
  const info = await evalJS("(" + init + ")()");
  console.log("RIG", JSON.stringify(info));
  if (process.argv.includes("--fps")) console.log("HEADLESS_RAF", await evalJS("(" + fps + ")()"));
  fs.mkdirSync(out, { recursive: true });
  for (const [name, width, height] of [["A", 360, 456], ["B", 448, 424], ["C", 284, 324], ["D", 366, 356], ["E", 284, 324]]) {
    if (!boards.includes(name)) continue;
    await cdp.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 2, mobile: false });
    await evalJS("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))");
    const pixels = await evalJS("v23." + name + "(" + (name === "A" ? JSON.stringify(refs) : "") + ")");
    if (errors.length) throw Error(errors.join("\n"));
    const file = path.join(out, name + ".png");
    fs.writeFileSync(file, Buffer.from(pixels, "base64"));
    console.log("SHOT", file);
    if (name === "B") console.log("MOTION", JSON.stringify(await evalJS("v23.log")));
  }
});
