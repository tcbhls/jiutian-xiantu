// v2.0 M4 核心 NPC / 道侣 / 首领真 3D 骨骼合影实拍（逐个待机神态 + 迈步）
// 用法：node tools/npc-capture.mjs [输出目录] [--mobile]
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { withGame } from "./browser-harness.mjs";

const outDir = path.resolve(process.argv.slice(2).find((a) => !a.startsWith("--")) || path.join(os.tmpdir(), "jt-npc-shots"));
fs.mkdirSync(outDir, { recursive: true });
const GROUPS = [["ycs", "ay", "lsn", "jxm", "zfy"], ["qx", "sm", "hc", "lzw", "chzr"], ["syq", "lpp", "gqh", "ql", "han"], ["boss", "licang", "blood_lord"]];

await withGame(async ({ evalJS, errors, cdp }) => {
  await evalJS(`(async () => {
    const j = window.__jt, s = j.newSave(); s.realm = 9; s.clock = 420 * 0.36; s.flags = { fly: 1 };
    await j.begin(s); j.paused = true;
    for (let i = 0; i < 60 && j.ui.dlgOpen; i++) { j.ui.advance(); j.sim(0.05); }
    await j.loadRigTemplate();
    const st = document.createElement("style"); st.textContent = "#ui,#labels,#toasts{display:none!important}"; document.head.appendChild(st);
    window.__line = [];
  })()`);
  let gi = 0;
  for (const g of GROUPS) {
    for (const walk of [false, true]) {
      const info = await evalJS(`(() => {
        const j = window.__jt, A = j.actors;
        for (const a of window.__line) { a.root.removeFromParent(); }
        window.__line = [];
        const kinds = ${JSON.stringify(g)}, x0 = j.P.x - 2.4, z0 = j.P.z + 1.2, out = [];
        kinds.forEach((k, i) => {
          const a = A.makeHumanoid(k); a.root.position.set(x0 + (i - (kinds.length - 1) / 2) * 1.25, j.P.y, z0); a.root.rotation.y = ${walk ? "0.3 + Math.PI / 2" : "0.3"};
          j.gfx.scene.add(a.root); window.__line.push(a);
          for (let f = 0; f < 45; f++) { if (${walk}) a.root.position.x += 0; A.animateHumanoid(a, 1 / 60, { speed: ${walk ? 0.4 : 0} }); }
          out.push(k + ":" + (a.rig && a.rig.ready ? a.rig.sel.parts.length : "proc"));
        });
        j.gfx.setZoom(1.9); j.gfx.target.set(x0, j.P.y + 0.95, z0); j.gfx.updateCamera(0);
        return out.join(" ");
      })()`);
      await evalJS("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))");
      const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
      const name = `npc_${gi}_${walk ? "walk" : "idle"}.png`;
      fs.writeFileSync(path.join(outDir, name), Buffer.from(data, "base64"));
      console.log(name, info);
    }
    gi++;
  }
  // 四足妖兽 / 灵兽：待机、对角小跑、扑咬峰值
  for (const [tag, st] of [["idle", "{ speed: 0 }"], ["trot", "{ speed: 0.9 }"], ["bite", "{ speed: 0, attack: { t: 0.5 } }"]]) {
    const info = await evalJS(`(async () => {
      const j = window.__jt, A = j.actors;
      for (const a of window.__line) a.root.removeFromParent();
      window.__line = [];
      await j.loadRigTemplate("./models/rig-beast.glb");
      const vs = [false, "alpha", "corrupt", "fox", "tiger", "leopard"], x0 = j.P.x - 2.4, z0 = j.P.z + 1.2, out = [];
      vs.forEach((v, i) => {
        const a = A.makeWolf(v); a.root.position.set(x0 + (i - 2.5) * 1.15, j.P.y, z0); a.root.rotation.y = 0.3 + Math.PI / 2;
        j.gfx.scene.add(a.root); window.__line.push(a);
        for (let f = 0; f < 37; f++) A.animateWolf(a, 1 / 60, ${st});
        out.push(String(v) + ":" + (a.rig && a.rig.ready ? "rig" : "proc"));
      });
      j.gfx.setZoom(1.9); j.gfx.target.set(x0, j.P.y + 0.6, z0); j.gfx.updateCamera(0);
      return out.join(" ");
    })()`);
    await evalJS("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))");
    const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(outDir, `beast_${tag}.png`), Buffer.from(data, "base64"));
    console.log("beast_" + tag, info);
  }
  await evalJS(`(() => { const j = window.__jt; for (const a of window.__line) { a.root.removeFromParent(); } })()`);
  if (errors.length) throw Error("控制台错误：\n" + errors.join("\n"));
});
