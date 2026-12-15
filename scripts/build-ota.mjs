// node scripts/build-ota.mjs 先构建再打包；在已编译 APK 的流水线中可用 --no-build 直接复用网页产物。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { deflateRawSync } from "node:zlib";
import { releasePaths } from "./release-files.mjs";

const cli = fileURLToPath(import.meta.url);
const game = path.resolve(path.dirname(cli),"../jiutian-3d");
const crcTable = Uint32Array.from({length:256}, (_,n) => {
  for (let i=0; i<8; i++) n=(n>>>1)^((n&1) ? 0xedb88320 : 0);
  return n;
});
function crc32(data) {
  let crc=0xffffffff;
  for (const byte of data) crc=(crc>>>8)^crcTable[(crc^byte)&255];
  return (~crc)>>>0;
}

// 固定顺序和时间，使完全相同的网页资源总能生成完全相同的 ZIP 与校验值。
function zip(root,files) {
  if (files.length>4096) throw Error("热更文件数量超过上限");
  const local=[], central=[];
  let rawBytes=0, offset=0, tableSize=0;
  for (const name of files) {
    const label=Buffer.from(name);
    const source=fs.readFileSync(path.join(root,"dist",name));
    rawBytes+=source.length;
    if (rawBytes>128*1024*1024 || label.length>512) throw Error("热更资源过大：" + name);
    if ((!source.length && ["index.html","game.js"].includes(name)) || /[\\:\x00-\x1f]/.test(name)) throw Error("无效热更文件："+name);
    const packed=deflateRawSync(source,{level:9});
    const h=Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50,0);
    h.writeUInt16LE(20,4); h.writeUInt16LE(0x800,6); h.writeUInt16LE(8,8);
    h.writeUInt16LE(33,12);
    h.writeUInt32LE(crc32(source),14);
    h.writeUInt32LE(packed.length,18); h.writeUInt32LE(source.length,22); h.writeUInt16LE(label.length,26);
    const c=Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50,0); c.writeUInt16LE(20,4);
    h.copy(c,6,4); c.writeUInt32LE(offset,42);
    local.push(h,label,packed);
    central.push(c,label);
    offset+=h.length+label.length+packed.length;
    tableSize+=c.length+label.length;
  }
  const end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50,0);
  end.writeUInt16LE(files.length,8); end.writeUInt16LE(files.length,10);
  end.writeUInt32LE(tableSize,12); end.writeUInt32LE(offset,16);
  if (tableSize+offset+end.length>64*1024*1024) throw Error("热更包超过 64 MiB，请改为升级安装包");
  return Buffer.concat([...local,...central,end]);
}

export function buildOta(root=game) {
  const app=JSON.parse(fs.readFileSync(path.join(root,"app.json"),"utf8"));
  const {versionName,versionCode,otaVersion,minNativeCode}=app;
  if (!/^\d{1,8}\.\d{1,8}\.\d{1,8}$/.test(versionName) ||
      !otaVersion?.startsWith(versionName+"-ota.") || !/^\d{1,8}\.\d{1,8}\.\d{1,8}-ota\.\d{1,8}$/.test(otaVersion) ||
      !Number.isSafeInteger(versionCode) || !Number.isSafeInteger(minNativeCode) ||
      minNativeCode<1 || minNativeCode>versionCode) throw Error("请检查 app.json 的四项版本号");
  const dir=path.join(root,"dist");
  // --no-build 不能给旧版游戏脚本重新贴标签。脚本中的四项版本信息直接来自它编译时内联的 app.json。
  const js=fs.readFileSync(path.join(dir,"game.js"),"utf8");
  const html=fs.readFileSync(path.join(dir,"index.html"),"utf8");
  const stamp=js.match(/versionName:\s*"([\d.]+)",\s*versionCode:\s*(\d+),\s*otaVersion:\s*"([\d.ota-]+)",\s*minNativeCode:\s*(\d+)\b/);
  if (!stamp || stamp[1]!==versionName || Number(stamp[2])!==versionCode ||
      stamp[3]!==otaVersion || Number(stamp[4])!==minNativeCode || !html.includes('<div class="ver">v'+versionName+' '))
    throw Error("网页构建信息与 app.json 不符，请先重新构建网页");
  const bundle=zip(root,releasePaths(root));
  // 使用带完整 otaVersion 的不可变文件名，避免 CDN 缓存旧清单与新覆盖包碰撞触发 SHA-256 校验失败
  const tag="v"+versionName, file="jiutian-3d-ota-v"+otaVersion+".zip", apk="jiutian-3d-"+tag+".apk";
  const base="https://github.com/tcbhls/jiutian-xiantu/releases/download/"+tag+"/";
  const mb=n=>+(n/1048576).toFixed(2);
  // 若本地无新编 APK（如云端纯 OTA 流水线），沿用仓库已发布清单中同版本的 apkSizeMb
  let apkSizeMb=fs.existsSync(path.join(dir,apk))?mb(fs.statSync(path.join(dir,apk)).size):null;
  if (apkSizeMb===null) {
    const trackedPath=path.join(root,"version.json");
    if (fs.existsSync(trackedPath)) {
      try {
        const prev=JSON.parse(fs.readFileSync(trackedPath,"utf8"));
        if (prev?.versionName===versionName && Number.isFinite(prev.apkSizeMb)) apkSizeMb=prev.apkSizeMb;
      } catch {}
    }
  }
  const meta={
    versionName,versionCode,otaVersion,minNativeCode,force:app.force===true,
    changelog:app.changelog||[
      "天机问命：排出本命紫微盘，开启四条宿命支线。",
      "战斗新增身侧弧形状态环与国风必杀特写。",
      "支持手机端检测新卷、热更资源与升级安装包。"
    ],
    otaZipUrl:base+file,otaSha256:createHash("sha256").update(bundle).digest("hex"),otaSizeMb:mb(bundle.length),
    apkUrl:base+apk,
    apkSizeMb
  };
  fs.writeFileSync(path.join(dir,file),bundle);
  const jsonText=JSON.stringify(meta,null,2)+"\n";
  fs.writeFileSync(path.join(dir,"version.json"),jsonText);
  return {file:path.join(dir,file),meta,jsonText};
}

if (process.argv[1] && path.resolve(process.argv[1])===cli) {
  if (!process.argv.includes("--no-build")) execFileSync(process.execPath,[path.join(game,"build.mjs")],{stdio:"inherit"});
  const {file,meta,jsonText}=buildOta();
  if (process.argv.includes("--sync-manifest")) {
    fs.writeFileSync(path.join(game,"version.json"),jsonText);
    console.log("✓ 已同步清单至 jiutian-3d/version.json");
  }
  console.log("✓ "+file+" ("+meta.otaSizeMb+" MiB)\n✓ dist/version.json · SHA-256 "+meta.otaSha256);
}
