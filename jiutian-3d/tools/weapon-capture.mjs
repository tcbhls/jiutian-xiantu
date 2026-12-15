// v2.0 武器双态挂点校准实拍：逐把武器「入战握持」与「脱战收纳」近景裁切并拼成对照表
// 用法：node tools/weapon-capture.mjs [输出目录] [--mobile]
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { withGame } from "./browser-harness.mjs";

const outDir = path.resolve(process.argv.slice(2).find((a) => !a.startsWith("--")) || path.join(os.tmpdir(), "jt-weapon-shots"));
fs.mkdirSync(outDir, { recursive: true });
const WEAPONS = ["w_old_sword", "w_wood_saber", "w_likun_saber", "w_peach_staff", "w_fuchen", "w_zhu_gourd", "w_wraps", "w_jingang",
  "ruyi:1", "ruyi:3", "ruyi:5", "ruyi:6", "w_qingming", "w_bihai", "w_wuya_box", "w_longhun_staff", "w_zhenhai_gauntlet",
  "w_pojun", "w_shoumen_spear", "w_huangsha_blades", "w_xuelian"];

await withGame(async ({ evalJS, errors, cdp }) => {
  await evalJS(`(async () => {
    const j = window.__jt, s = j.newSave();
    s.realm = 9; s.clock = 420 * 0.36; s.flags = { fly: 1, gotS2: 1, gotS3: 1 };
    await j.begin(s); j.paused = true;
    for (let i = 0; i < 60 && j.ui.dlgOpen; i++) { j.ui.advance(); j.sim(0.05); }
    for (let i = 0; i < 100 && !(j.hero.rig && j.hero.rig.ready); i++) await new Promise(r => setTimeout(r, 100));
    const st = document.createElement("style"); st.textContent = "#ui,#labels,#toasts{display:none!important}"; document.head.appendChild(st);
    window.__x0 = j.P.x - 2.2; window.__z0 = j.P.z + 0.6;
  })()`);
  const tiles = [];
  for (const w of WEAPONS) {
    for (const armed of [true, false]) {
      const info = await evalJS(`(() => {
        const j = window.__jt, s = j.S;
        const id = ${JSON.stringify(w)}.startsWith("ruyi:") ? "w_ruyi" : ${JSON.stringify(w)};
        if (id === "w_ruyi") s.ruyi = +${JSON.stringify(w)}.split(":")[1] || 1;
        j.grantGear(s, id, true); j.onEquipChange();
        const h = j.hero; j.P.x = window.__x0; j.P.z = window.__z0; j.P.face = 0.3 + 0.75; j.P.combat = 0; j.sim(0.3);
        h.drawn = ${armed} ? 1 : 0;
        for (let i = 0; i < 50; i++) j.actors.animateHumanoid(h, 1 / 60, { speed: 0, armed: ${armed} });
        j.gfx.setZoom(3.6); j.gfx.target.set(h.root.position.x, h.root.position.y + 0.9, h.root.position.z); j.gfx.updateCamera(0);
        const v = new j.THREE.Vector3(); h.root.getWorldPosition(v); v.y += 0.9; const o = {}; j.gfx.project(v, o);
        return { x: o.x, y: o.y, ready: !!(h.rig && h.rig.ready), wv: !!(h.weapon && h.weapon.visible) };
      })()`);
      await evalJS("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))");
      const W = 230, H = 250;
      const { data } = await cdp.send("Page.captureScreenshot", { format: "png", clip: { x: Math.max(0, info.x - W / 2), y: Math.max(0, info.y - H / 2 - 10), width: W, height: H, scale: 1 } });
      const name = `${w.replace(":", "_")}_${armed ? "drawn" : "stowed"}.png`;
      fs.writeFileSync(path.join(outDir, name), Buffer.from(data, "base64"));
      tiles.push(name);
      console.log(name, JSON.stringify(info));
    }
  }
  fs.writeFileSync(path.join(outDir, "tiles.json"), JSON.stringify(tiles));
  if (errors.length) throw Error("控制台错误：\n" + errors.join("\n"));
});
