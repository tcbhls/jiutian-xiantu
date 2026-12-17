// 从当前项目 dist 实拍。node tools/v24-video.mjs [--out=路径.mp4] [--draft]
// 只依赖本机 Chrome、FFmpeg (libx264) 与 ffprobe；预演 --draft 在临时目录输出 960×540。
// 逐帧推进原游戏时钟，FFmpeg 管道背压只影响导出耗时，既不跳帧也不补帧。
import { withGame } from "./browser-harness.mjs";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const draft = process.argv.includes("--draft");
const out = path.resolve(process.argv.find(a => a.startsWith("--out="))?.slice(6)
  || (draft ? path.join(os.tmpdir(), "Qingyun-draft.mp4") :
    fileURLToPath(new URL("../../../xiuxian-video/Qingyun-60fps.mp4", import.meta.url))));
const fps = 60, frames = 14 * fps, width = draft ? 960 : 1920, height = width * 9 / 16;
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
if (fs.existsSync(chrome)) process.env.CHROME_PATH ||= chrome;

async function choreograph(width, height) {
  const j = window.__jt, { P, gfx, input, fx, THREE } = j;
  await j.loadRigTemplate();
  const save = Object.assign(j.newSave(), {
    time: 2, realm: 9, clock: 420 * .36, ruyi: 3, map: "penglai", x: 13.26, z: 5.23
  });
  j.grantGear(save, "w_qingfeng", true);
  await j.begin(save);
  j.paused = true;
  P.face = .08;
  j.sim(.9);
  if (!j.hero.rig?.ready || j.mapId !== save.map || j.ui.dlgOpen || gfx.style !== "hd")
    throw Error("未能进入蓬莱高清实景");
  const { cam } = gfx, target = new THREE.Vector3(), v = new THREE.Vector3();
  const original = cam.getWorldDirection(v).negate();
  const inputYaw = Math.atan2(original.x, original.z);
  const canvas = document.createElement("canvas");
  Object.assign(canvas, { width, height });
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.imageSmoothingQuality = "high";
  const stats = { map: j.mapId, resolution: [gfx.canvas.width, gfx.canvas.height],
    initial: j.S.eq.w, meters: 0, stride: 0, frames: 0, peak: {}, gear: {} };
  function peak(k, a, f) {
    if (!stats.peak[k] || a > stats.peak[k][0]) stats.peak[k] = [+a.toFixed(4), f];
  }
  // 齐天六槽通过游戏装备接口一次提交。所有圆环、金星和足迹都由游戏自身的粒子系统绘制。
  function change() {
    const set = j.ARMOR.ARMOR_SETS.set_dasheng;
    for (const id of [...set.pieces, set.weapon]) j.grantGear(j.S, id, true);
    j.onEquipChange();
    stats.gear = { ...j.S.eq };
    fx.ring(P.x, P.y + .05, P.z, 1.5, 0xffd46a, .57);
    fx.sparkle(P.x, P.y + .15, P.z, 0xffb831, 24);
    fx.flashLight(P.x, P.y + 1.5, P.z, 0xffdc84, 3.6, 5, .36);
  }
  window.takeFrame = f => {
    if (stats.frames !== f) throw Error("捕获帧号不连续：" + f);
    const t = f / 60, s = (a, b) => {
      const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
      return u * u * (3 - 2 * u);
    };
    const moving = s(4.35, 4.72) * (1 - s(8.14, 8.54));
    const heading = -.65 - .95 * s(4.3, 5.75) + .55 * s(5.85, 7.08)
      - .19 * s(7.08, 7.55) + .73 * s(7.63, 8.38);
    // 原地转身 → 拔青锋 → 左摇杆沿弧线跑入护礁阵。移动段的速度、碰撞、朝向和骨骼全由游戏处理。
    if (t < 4.45) P.face = .08 - 2 * Math.PI * s(.34, 3.95) - .73 * s(3.84, 4.6);
    if (f === 235 || f === 559) P.combat = 10;
    if (f === 511) P.combat = 0; // 收剑归鞘，停稳后再换装、取棒。
    input.mx = Math.sin(heading - inputYaw) * moving * 3.9 / 5.3;
    input.mz = Math.cos(heading - inputYaw) * moving * 3.9 / 5.3;
    if (f === 536) fx.ring(P.x, P.y + .055, P.z, .91, 0xfff0a4, .47);
    if (f === 547) change();
    if (t > 9.2) P.face = -.51 + (2 * Math.PI + .46) * s(9.65, 13.54);
    const x = P.x, z = P.z;
    j.tick(1 / 60, false);
    const h = j.hero;
    if (!h.rig?.ready || !h.root.visible || j.ui.dlgOpen || P.fly || P.dead)
      throw Error("帧 " + f + " 角色离开地面或进入非正常状态");
    stats.meters += Math.hypot(P.x - x, P.z - z);
    if (h.rig.actions.Run.getEffectiveWeight() > .95 && h.weapon?.visible) stats.stride++;
    if (((f >= 270 && f < 511) || f >= 580) && !h.weapon?.visible)
      throw Error("第 " + f + " 帧武器不可见");

    // 45° 正交机位，提前给拔剑和双翎腾出空间；跟跑时给运动前方留白，不靠帧间裁剪稳定画面。
    const ready = s(3.45, 4.25), run = s(4.22, 5.3) * (1 - s(7.8, 8.8)), gold = s(8.76, 9.57);
    const yaw = .08 - .16 * s(0, 4.6) - .32 * s(4.55, 5.64) + .49 * s(5.69, 7.85)
      - .12 * s(8.5, 11.8) + .14 * s(11.9, 14);
    const span = 2.04 - .18 * s(.1, 3.6) + .96 * ready - .48 * run
      + .22 * gold - .51 * s(12.05, 13.98);
    target.set(P.x + .046 * P.vx, P.y + .79 - .57 * ready + .42 * run + .58 * gold, P.z + .03 * P.vz);
    cam.position.set(Math.sin(yaw), 1, Math.cos(yaw)).multiplyScalar(60 * Math.SQRT1_2).add(target);
    cam.lookAt(target);
    Object.assign(cam, { left: -span * 8 / 9, right: span * 8 / 9, top: span / 2, bottom: -span / 2 });
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    gfx.render();
    // 记录真实蒙皮顶点及兵刃取景余量，以便复查新版本的身高、长翎、如意棒。
    const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const local = new THREE.Matrix4();
    h.weapon?.traverseVisible(o => {
      if (!o.isMesh || !o.layers.isEnabled(0) || o.material.transparent || o.userData.isAnimeOutline) return;
      let depth = -Infinity;
      for (let i = 0; i < o.geometry.attributes.position.count; i++) {
        o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld);
        depth = Math.max(depth, j.G.groundH(v.x, v.z) - v.y);
      }
      peak(j.S.eq.w + "_below", depth, f);
      if (depth > 0) stats.penetrationFrames = (stats.penetrationFrames || 0) + 1;
    });
    h.root.traverseVisible(o => {
      if (!o.isMesh || !o.layers.isEnabled(0) || o.material.transparent || o.userData.isSilhouette) return;
      local.multiplyMatrices(vp, o.matrixWorld);
      let left = 0, top = 0, bottom = 0;
      for (let i = 0; i < o.geometry.attributes.position.count; i++) {
        o.getVertexPosition(i, v).applyMatrix4(local);
        left = Math.max(left, Math.abs(v.x));
        top = Math.max(top, v.y);
        bottom = Math.max(bottom, -v.y);
      }
      peak("x", left, f); peak("top", top, f); peak("bottom", bottom, f);
      if (Math.max(left, top, bottom) > .98) throw Error("角色或武器过于接近边缘，帧号 " + f);
    });
    // 使用原生 WebGL 画布，不读取页面 HUD、更不叠加字幕或水印。
    ctx.drawImage(gfx.canvas, 0, 0, width, height);
    stats.frames++;
    return canvas.toDataURL().split(",")[1];
  };
  window.takeStats = stats;
  return stats;
}

if (path.extname(out).toLowerCase() !== ".mp4") throw Error("--out 需要 .mp4 文件名");
for (const binary of ["ffmpeg", "ffprobe"])
  execFileSync(binary, ["-version"], { windowsHide: true, stdio: "ignore" });
fs.mkdirSync(path.dirname(out), { recursive: true });
const part = out + ".partial-" + process.pid + ".mp4";
const proc = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y",
  "-f", "image2pipe", "-framerate", String(fps), "-vcodec", "png", "-i", "pipe:0",
  "-an", "-vf", "scale=out_color_matrix=bt709:out_range=tv", "-pix_fmt", "yuv420p",
  "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
  "-c:v", "libx264", "-crf", draft ? "18" : "15", "-preset", draft ? "veryfast" : "medium",
  "-threads", "6", "-movflags", "+faststart", part], { windowsHide: true, stdio: ["pipe", "ignore", "inherit"] });
const finished = once(proc, "close");
let ioError;
proc.stdin.on("error", e => { ioError = e; });
try {
  await withGame(async ({ evalJS, errors, cdp }) => {
    await cdp.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: draft ? 1 : 2, mobile: false });
    console.log("START", await evalJS("(" + choreograph + ")(" + width + "," + height + ")"));
    for (let f = 0; f < frames; f++) {
      const data = await evalJS("takeFrame(" + f + ")");
      if (errors.length) throw Error(errors.join("\n"));
      if (ioError || !proc.stdin.writable) throw ioError || Error("FFmpeg 已退出");
      if (!proc.stdin.write(Buffer.from(data, "base64"))) await once(proc.stdin, "drain");
      if (!(f % 120)) console.log(f, "/", frames);
    }
    const stats = await evalJS("takeStats");
    console.log("TAKE", stats);
    if (stats.stride < 180 || stats.meters < 13 || stats.gear.w !== "w_ruyi" ||
        Object.values(stats.gear).filter(id => id?.includes("dasheng")).length !== 5)
      throw Error("持剑地面跑或齐天套换装不完整");
    if (!draft && stats.penetrationFrames) throw Error("兵刃低于地面，详见 TAKE 中的峰值与帧号");
  });
  proc.stdin.end();
  if ((await finished)[0] !== 0) throw Error("FFmpeg 编码失败");
  // 检查每帧解码后的时间戳，不仅检查容器声明的平均帧率。
  const video = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0",
    "-show_entries", "frame=pts:stream=codec_name,width,height,avg_frame_rate,nb_frames,duration,time_base",
    "-of", "json", part], { windowsHide: true, encoding: "utf8" }));
  const probe = video.streams[0], [n, d] = probe.time_base.split("/").map(Number);
  if (video.frames.length !== frames || video.frames.some((v, i) => v.pts * n * fps !== i * d))
    throw Error("解码后的帧数或帧间隔不符合 60 Hz");
  if (probe.codec_name !== "h264" || probe.width !== width || probe.height !== height ||
      probe.avg_frame_rate !== "60/1" || +probe.nb_frames !== frames || +probe.duration !== frames / fps)
    throw Error("视频参数错误：" + JSON.stringify(probe));
  fs.renameSync(part, out);
  console.log("OUTPUT", out, probe);
} finally {
  if (proc.exitCode === null) proc.kill();
  await finished;
  fs.rmSync(part, { force: true });
}
