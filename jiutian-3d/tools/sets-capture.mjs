// v2.0 六槽套装实拍：小米 14 横屏「装备」面板 + 八套主题套装齐套真 3D 换装正/背对比 + 武器握持校准
// 用法：node tools/sets-capture.mjs [输出目录] [--mobile]
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { withGame } from "./browser-harness.mjs";

const outDir = path.resolve(process.argv.slice(2).find((a) => !a.startsWith("--")) || path.join(os.tmpdir(), "jt-sets-shots"));
fs.mkdirSync(outDir, { recursive: true });
const only = (process.argv.find((a) => a.startsWith("--only=")) || "").slice(7).split(",").filter(Boolean);

await withGame(async ({ evalJS, errors, cdp }) => {
  const shot = async (name) => {
    await evalJS("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))");
    const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(outDir, name), Buffer.from(data, "base64"));
    console.log("SHOT", name);
  };
  await evalJS(`(async () => {
    const j = window.__jt, s = j.newSave();
    s.realm = 9; s.clock = 420 * 0.36; s.ruyi = 3; s.flags = { fly: 1, gotS2: 1, gotS3: 1, chapter1: 1, chapter2: 1 };
    await j.begin(s); j.paused = true;
    for (let i = 0; i < 60 && j.ui.dlgOpen; i++) { j.ui.advance(); j.sim(0.05); }
    for (let i = 0; i < 100 && !(j.hero.rig && j.hero.rig.ready); i++) await new Promise(r => setTimeout(r, 100));
    window.__x0 = j.P.x - 2.2; window.__z0 = j.P.z + 0.6;
    window.__wearSet = (id) => { const set = j.ARMOR.ARMOR_SETS[id]; for (const p of set.pieces) { j.grantGear(j.S, p, false); j.S.eq[j.EQUIP[p].slot] = p; } j.grantGear(j.S, set.weapon, true); j.onEquipChange(); };
  })()`);
  const stage = (face, zoom = 3.4, armed = false) => evalJS(`(() => {
    const j = window.__jt, h = j.hero;
    j.input.mx = j.input.mz = 0; j.P.vx = j.P.vz = 0; j.P.atkI = -1; j.P.combat = 0; j.P.x = window.__x0; j.P.z = window.__z0; j.P.face = ${face};
    j.sim(0.4); for (let i = 0; i < 40; i++) j.actors.animateHumanoid(h, 1 / 60, { speed: 0, armed: ${armed} });
    j.gfx.setZoom(${zoom}); j.gfx.target.set(h.root.position.x, h.root.position.y + 0.85, h.root.position.z);
    return h.rig && h.rig.ready ? h.rig.sel.parts.join(",") : "no-rig";
  })()`);
  if (!only.length || only.includes("panel")) {
    await evalJS(`(() => { const j = window.__jt; window.__wearSet("set_qingming"); j.openMenu("装备"); })()`);
    await shot("00_equip_panel.png");
    await evalJS(`(() => { const b = document.querySelector('#panel .body'); if (b) b.scrollTop = 9999; })()`);
    await shot("00_equip_panel_scroll.png");
    await evalJS(`(() => { const j = window.__jt; j.ui.closePanel(); })()`);
  }
  const ids = Object.keys(await evalJS(`window.__jt.ARMOR.ARMOR_SETS`));
  for (const id of ids) {
    if (only.length && !only.includes(id)) continue;
    await evalJS(`window.__wearSet(${JSON.stringify(id)})`);
    console.log(id, await stage(0.3 + 0.5, 3.4, false));
    await shot(`set_${id}_front.png`);
    await stage(0.3 + Math.PI + 0.4, 3.4, false);
    await shot(`set_${id}_back.png`);
    await stage(0.3 + 1.0, 3.4, true);
    await shot(`set_${id}_armed.png`);
  }
  if (errors.length) throw Error("控制台错误：\n" + errors.join("\n"));
});
