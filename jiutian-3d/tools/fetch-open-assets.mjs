// v2.1 开源专业动漫/兽类/建筑底模合法搬运脚本（仅下载至系统临时目录，绝不提交进 git）
// 用法：node jiutian-3d/tools/fetch-open-assets.mjs [目标目录] [--all]
// 说明：
//   - VRM 角色底模来源：madjin/vrm-samples（VRoid Studio 官方样例，开放测试/改造）与 pixiv/three-vrm（MIT）
//   - 兽类与村镇道具底模来源：Quaternius（CC0 Public Domain，镜像 trebeljahr/quaternius-showcase）
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const args = process.argv.slice(2);
const fetchAll = args.includes("--all");
const dirArg = args.find((a) => !a.startsWith("--"));
export const OPEN_ASSETS_DIR = path.resolve(
  dirArg || process.env.JT_OPEN_ASSETS_DIR || path.join(os.tmpdir(), "jiutian-open-assets")
);

const ASSETS = [
  // 阶段一核心：专业人类雕刻日系动漫男女底模（VRM 本质即标准 glTF 2.0 二进制 .glb）
  {
    id: "avatar_male",
    file: "AvatarSample_B.glb",
    url: "https://raw.githubusercontent.com/madjin/vrm-samples/master/vroid/stable/AvatarSample_B.vrm",
    license: "VRoid Official Sample (madjin/vrm-samples)",
    minBytes: 5_000_000,
    tier: 1,
  },
  {
    id: "avatar_female",
    file: "AvatarSample_A.glb",
    url: "https://raw.githubusercontent.com/madjin/vrm-samples/master/vroid/stable/AvatarSample_A.vrm",
    license: "VRoid Official Sample (madjin/vrm-samples)",
    minBytes: 5_000_000,
    tier: 1,
  },
  // CC0 村镇基础道具参考底模（水井/货摊/木箱/木桶）
  {
    id: "prop_well",
    file: "Well.glb",
    url: "https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/medieval_village_pack/Well.glb",
    license: "CC0 (Quaternius)",
    minBytes: 20_000,
    tier: 1,
  },
  {
    id: "prop_stall",
    file: "MarketStand_1.glb",
    url: "https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/medieval_village_pack/MarketStand_1.glb",
    license: "CC0 (Quaternius)",
    minBytes: 20_000,
    tier: 1,
  },
  {
    id: "prop_crate",
    file: "Crate.glb",
    url: "https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/medieval_village_pack/Crate.glb",
    license: "CC0 (Quaternius)",
    minBytes: 10_000,
    tier: 1,
  },
  {
    id: "prop_barrel",
    file: "Barrel.glb",
    url: "https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/medieval_village_pack/Barrel.glb",
    license: "CC0 (Quaternius)",
    minBytes: 10_000,
    tier: 1,
  },
  // 阶段二：CC0 风格化四足妖兽底模与丰富发型底模
  {
    id: "beast_wolf",
    file: "Wolf.glb",
    url: "https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/animals_pack/Wolf.glb",
    license: "CC0 (Quaternius)",
    minBytes: 100_000,
    tier: 1,
  },
  {
    id: "beast_fox",
    file: "Fox.glb",
    url: "https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/animals_pack/Fox.glb",
    license: "CC0 (Quaternius)",
    minBytes: 100_000,
    tier: 2,
  },
  {
    id: "hair_male",
    file: "HairSample_Male.glb",
    url: "https://raw.githubusercontent.com/madjin/vrm-samples/master/vroid/beta/HairSample_Male.vrm",
    license: "VRoid Official Sample (madjin/vrm-samples)",
    minBytes: 5_000_000,
    tier: 2,
  },
  {
    id: "hair_female",
    file: "HairSample_Female.glb",
    url: "https://raw.githubusercontent.com/madjin/vrm-samples/master/vroid/beta/HairSample_Female.vrm",
    license: "VRoid Official Sample (madjin/vrm-samples)",
    minBytes: 5_000_000,
    tier: 2,
  },
];

function isValidGlb(fp, minBytes) {
  if (!fs.existsSync(fp)) return false;
  const st = fs.statSync(fp);
  if (st.size < minBytes) return false;
  const fd = fs.openSync(fp, "r");
  const hdr = Buffer.alloc(4);
  fs.readSync(fd, hdr, 0, 4, 0);
  fs.closeSync(fd);
  return hdr.toString("ascii") === "glTF";
}

function downloadFile(url, dest) {
  const tmp = dest + ".part";
  // 优先调用系统 curl.exe，自动继承系统代理与 TLS 证书
  const r = spawnSync("curl.exe", ["-fSL", "--retry", "3", "--connect-timeout", "20", "-o", tmp, url], {
    stdio: "inherit",
  });
  if (r.status !== 0) {
    if (fs.existsSync(tmp)) fs.rmSync(tmp, { force: true });
    throw new Error(`下载失败 (exit=${r.status}): ${url}`);
  }
  fs.renameSync(tmp, dest);
}

fs.mkdirSync(OPEN_ASSETS_DIR, { recursive: true });
const list = ASSETS.filter((a) => fetchAll || a.tier === 1);
const manifest = {};

for (const a of list) {
  const dest = path.join(OPEN_ASSETS_DIR, a.file);
  if (isValidGlb(dest, a.minBytes)) {
    const mb = (fs.statSync(dest).size / 1048576).toFixed(2);
    console.log(`[缓存命中] ${a.id.padEnd(14)} -> ${a.file} (${mb} MB) [${a.license}]`);
  } else {
    console.log(`[开始下载] ${a.id} <- ${a.url}`);
    downloadFile(a.url, dest);
    if (!isValidGlb(dest, a.minBytes)) {
      fs.rmSync(dest, { force: true });
      throw new Error(`校验失败：${a.file} 不是有效的 glTF/GLB 文件`);
    }
    const mb = (fs.statSync(dest).size / 1048576).toFixed(2);
    console.log(`[下载完成] ${a.id.padEnd(14)} -> ${a.file} (${mb} MB)`);
  }
  manifest[a.id] = { file: dest, license: a.license, url: a.url };
}

fs.writeFileSync(path.join(OPEN_ASSETS_DIR, "manifest.json"), JSON.stringify(manifest, null, 2), "utf8");
console.log(`\n✓ 全部 ${list.length} 项开源专业底模已就绪：${OPEN_ASSETS_DIR}`);
