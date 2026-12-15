// v2.0 真 3D 骨骼换装角色无头实拍验收：待机/走/跑多相位、拔剑握持、收剑归鞘、普攻峰值帧、打坐、御剑、背身剪影
// 用法：node tools/rig3d-capture.mjs [输出目录] [--mobile]
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { withGame } from "./browser-harness.mjs";

const outDir = path.resolve(process.argv.slice(2).find((a) => !a.startsWith("--")) || path.join(os.tmpdir(), "jt-rig3d-shots"));
fs.mkdirSync(outDir, { recursive: true });

await withGame(async ({ evalJS, errors, cdp }) => {
  const shot = async (name) => {
    await evalJS("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))");
    const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
    const fp = path.join(outDir, name);
    fs.writeFileSync(fp, Buffer.from(data, "base64"));
    console.log("SHOT", fp);
  };
  await evalJS(`(async () => {
    const j = window.__jt;
    const s = j.newSave();
    s.realm = 6; s.clock = 420 * 0.36;
    s.flags = Object.assign(s.flags || {}, { gotS2: 1, gotS3: 1, fly: 1 });
    await j.begin(s);
    j.paused = true;
    const st = document.createElement("style");
    st.textContent = "#toasts,#zone,#labels,#pad,#acts,#quest,#mini{display:none!important}";
    document.head.appendChild(st);
    for (let i = 0; i < 100 && !(j.hero.rig && j.hero.rig.ready); i++) await new Promise(r => setTimeout(r, 100));
    for (let i = 0; i < 60 && j.ui.dlgOpen; i++) { j.ui.advance(); j.sim(0.05); }
    window.__x0 = j.P.x - 2.2; window.__z0 = j.P.z + 0.6;
  })()`);
  const info = await evalJS(`(() => { const j = window.__jt; return { rig: j.rigStats(), ready: !!(j.hero.rig && j.hero.rig.ready), px: j.gfx.px, rw: j.gfx.rw } })()`);
  console.log("RIG", JSON.stringify(info));
  if (!info.ready) throw Error("真 3D 骨骼模型未就绪：" + JSON.stringify(info));

  const stage = (face, zoom = 3.6) => evalJS(`(() => {
    const j = window.__jt;
    j.input.mx = 0; j.input.mz = 0; j.P.vx = j.P.vz = 0; j.P.atkI = -1; j.P.combat = 0;
    j.P.face = ${face}; j.P.x = window.__x0; j.P.z = window.__z0; j.sim(0.6);
    j.gfx.setZoom(${zoom}); j.gfx.target.set(j.P.x, j.P.y + 0.85, j.P.z);
  })()`);
  const pose = (st, frames, move = 0) => evalJS(`(() => {
    const j = window.__jt, h = j.hero, A = j.actors;
    for (let i = 0; i < ${frames}; i++) {
      h.root.position.x += Math.sin(h.root.rotation.y) * ${move} / 60;
      h.root.position.z += Math.cos(h.root.rotation.y) * ${move} / 60;
      A.animateHumanoid(h, 1 / 60, ${JSON.stringify(st)});
    }
    j.gfx.target.set(h.root.position.x, h.root.position.y + 0.85, h.root.position.z);
    const r = h.rig, b = r.bones;
    return { zoom: +j.gfx.zoom.toFixed(2), dlg: !!j.ui.dlgOpen, thighL: +b.ThighL.quaternion.x.toFixed(3), thighR: +b.ThighR.quaternion.x.toFixed(3), shinL: +b.ShinL.quaternion.x.toFixed(3), weaponVis: !!(h.weapon && h.weapon.visible), hiltVis: !!(h.hilt && h.hilt.visible) };
  })()`);

  await stage(0.3);
  console.log("idle", JSON.stringify(await pose({ speed: 0 }, 50)));
  await shot("01_idle_front.png");
  await stage(0.3 + Math.PI);
  await pose({ speed: 0 }, 30);
  await shot("02_idle_back.png");
  await stage(0.3 + Math.PI / 2);
  for (const [k, n] of [["a", 9], ["b", 15], ["c", 15]]) {
    console.log("walk" + k, JSON.stringify(await pose({ speed: 0.32 }, n, 1.5)));
    await shot(`03_walk_${k}.png`);
  }
  for (const [k, n] of [["a", 30], ["b", 10], ["c", 10]]) {
    console.log("run" + k, JSON.stringify(await pose({ speed: 1 }, n, 5.3)));
    await shot(`04_run_${k}.png`);
  }
  await stage(0.3 + 0.9);
  console.log("armed", JSON.stringify(await pose({ speed: 0, armed: true }, 40)));
  await shot("05_sword_drawn.png");
  console.log("sheathed", JSON.stringify(await pose({ speed: 0, armed: false }, 40)));
  await shot("06_sword_sheathed.png");
  await stage(0.3 + 0.7);
  for (const [k, sec, ai] of [["a", 0.14, 0], ["b", 0.18, 1], ["c", 0.2, 2]]) {
    await evalJS(`(() => { const j = window.__jt; j.P.atkI = -1; j.startAttack(${ai}); j.sim(${sec}); j.gfx.target.set(j.P.x, j.P.y + 0.85, j.P.z); })()`);
    await shot(`07_attack_${k}.png`);
  }
  await stage(0.6);
  await pose({ speed: 0, sit: true }, 60);
  await shot("08_meditate.png");
  await stage(0.3 + 1.1);
  await pose({ speed: 0.6, fly: true }, 40);
  await shot("09_fly.png");
  await stage(0.3, 1.2);
  await pose({ speed: 0 }, 10);
  await shot("10_scene_wide.png");
  if (errors.length) throw Error("控制台错误：\n" + errors.join("\n"));
  console.log("完成：", outDir);
});
