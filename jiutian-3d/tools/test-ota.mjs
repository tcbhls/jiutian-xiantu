// 构建独立测试目录，复用发布脚本及安卓壳实际使用的 Java 摘要、解包代码。
import assert from "node:assert/strict";
import { build } from "esbuild";
import vm from "node:vm";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { buildOta } from "../../scripts/build-ota.mjs";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const rules=fs.readFileSync(path.join(root,"src/updater-core.js"));
const {compareVersion,updateRoute,fetchManifest}=await import("data:text/javascript;base64,"+rules.toString("base64"));
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"jt-update-"));
const tc=path.resolve(root,"../jiutian-app/.toolchain");
const jdk=fs.existsSync(tc)&&fs.readdirSync(tc).find(item=>/^jdk/i.test(item));
const tool=name=>jdk?path.join(tc,jdk,"bin",name+(process.platform==="win32"?".exe":"")):name;
const run=(cmd,args)=>execFileSync(tool(cmd),args,{stdio:"inherit",cwd:tmp});

try {
  const file=(name,txt)=>{
    const target=path.join(tmp,name);
    fs.mkdirSync(path.dirname(target),{recursive:true});
    fs.writeFileSync(target,txt);
  };
  const app=JSON.parse(fs.readFileSync(path.join(root,"app.json"),"utf8"));
  file("app.json",JSON.stringify(app));
  file("dist/index.html",'<div class="ver">v'+app.versionName+' · 试作</div>');
  file("dist/game.js","window.ok = true;");
  assert.throws(()=>buildOta(tmp),/构建信息/);
  const stamp=meta=>"window.build="+JSON.stringify(meta).replace(/"([a-zA-Z]+)":/g,"$1:");
  file("dist/game.js",stamp({...app,otaVersion:"0.9.0-ota.3"}));
  assert.throws(()=>buildOta(tmp),/构建信息/);
  const code=(await build({
    entryPoints:[path.join(root,"src/updater.js")],bundle:true,write:false,minify:true,format:"iife",
    globalName:"Updates",target:"es2019",define:{
      __APP_VERSION__:JSON.stringify(app.versionName),__OTA_VERSION__:JSON.stringify(app.otaVersion),
      __MIN_NATIVE__:String(app.minNativeCode)
    }
  })).outputFiles[0].text;
  file("dist/game.js",code);
  function probe(activeOta) {
    let marks=0;
    const scope={window:{JTNative:{
      getNativeInfo:()=>JSON.stringify({...app,isAndroid:true,activeOta}),
      markBootOk:()=>marks++
    }},document:{getElementById:()=>null,addEventListener(){}},setTimeout(){}};
    vm.runInNewContext(code,scope);
    const service=scope.Updates.createUpdater({ui:{}});
    service.title();
    assert.equal(marks,0);
    service.bootOk();service.bootOk();
    return marks;
  }
  assert.equal(probe(app.otaVersion),1);
  assert.equal(probe("0.8.0-ota.99"),0);
  assert.equal(probe(""),1);
  console.log("✓ 正式压缩包版本校验、标题未渲染禁止确认、错误激活目录拒绝确认、首帧只确认一次");
  for (const rel of ["assets","dist"]) file(rel+"/cutin/紫微.mp4","短片占位");
  file("dist/old.apk","旧版"); file("dist/old.zip","旧包");
  file("dist/version.json","过期清单");
  const {meta,file:zip}=buildOta(tmp);
  const bytes=fs.readFileSync(zip);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(tmp,"dist/version.json"),"utf8")),meta);
  assert.equal(createHash("sha256").update(bytes).digest("hex"),meta.otaSha256);
  assert.equal(buildOta(tmp).meta.otaSha256,meta.otaSha256);
  for (const name of ["old.apk","old.zip","version.json"]) assert(!bytes.includes(name));
  assert(bytes.includes("cutin/紫微.mp4"));
  assert.equal(compareVersion("1.1.0-ota.10","1.1.0-ota.2"),1);
  assert.equal(compareVersion("1.10.0","1.9.9-ota.99"),1);
  assert.equal(compareVersion("1.0.1","1.1.1"),-1);
  assert.equal(compareVersion("1.0.1","1.0.1-ota.0"),0);
  assert(Number.isNaN(compareVersion("xxx","1.0.0")));
  const mine={versionName:"1.0.0",versionCode:app.minNativeCode,activeOta:"1.0.0-ota.1",isAndroid:true};
  assert.equal(updateRoute(meta,mine),"ota");
  const forOta=(seq,extra={})=>{
    const otaVersion=meta.versionName+"-ota."+seq;
    return {...meta,otaVersion,otaZipUrl:meta.otaZipUrl.replace(meta.otaVersion,otaVersion),...extra};
  };
  const older=forOta(3,{minNativeCode:app.minNativeCode+10,versionCode:app.versionCode+10});
  assert.equal(updateRoute(older,{...mine,versionName:meta.versionName,activeOta:meta.versionName+"-ota.8"}),"current");
  assert.equal(updateRoute(meta,{...mine,activeOta:""}),"ota");
  assert.equal(updateRoute(meta,{...mine,versionCode:app.minNativeCode-1}),"apk");
  assert.equal(updateRoute(meta,{...mine,isAndroid:false}),"web");
  assert.equal(updateRoute(meta,{...mine,activeOta:meta.otaVersion}),"current");
  for (const bad of [{otaSha256:"123"},{otaSha256:"g".repeat(64)},{otaZipUrl:"file:///tmp/a.zip"},
      {otaZipUrl:meta.otaZipUrl.replace(meta.otaVersion,meta.versionName+"-ota.99")},
      {otaVersion:"../1.2.3"},{versionCode:0},{minNativeCode:0}]) assert.throws(()=>updateRoute({...meta,...bad},mine));
  let count=0;
  const found=await fetchManifest(mine,async()=>{
    if (++count===1) throw Error("模拟断网");
    return {ok:true,text:async()=>JSON.stringify(count===2?{}:meta)};
  });
  assert.deepEqual(found,meta); assert.equal(count,3);
  // 镜像样本独立于自动递增的发布版本：剔除摘要无效的 9，再从 7 和 8 里选 8。
  const mirrors=[forOta(7),forOta(9,{otaSha256:""}),forOta(8)];
  let i=0;
  const best=await fetchManifest(mine,async()=>{const m=mirrors[i++];return {ok:true,text:async()=>JSON.stringify(m)};});
  assert.equal(best.otaVersion,mirrors[2].otaVersion);
  await assert.rejects(fetchManifest(mine,async()=>({ok:false})));
  console.log("✓ 版本比较、双轨分流、多源/离线、ZIP 内容清单和 SHA-256 一致性");
  // 两个独立存储模拟内置 A 与热更 B。B 进度回到 A 时，既要替换旧卷也要保住 A 的后续独立写入。
  const fileRules=fs.readFileSync(path.join(root,"src/updater-slots.js"));
  const {snapshotSlots,restoreSlots}=await import("data:text/javascript;base64,"+fileRules.toString("base64"));
  function db() {
    const data=new Map();
    return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  }
  let previous="",backup=null;
  const bridge={
    keepSlots:text=>{previous=text;return true;},
    previousSlots:()=>previous,
    backupSlots:text=>{backup=JSON.parse(text);return true;}
  };
  const a=db(),b=db(),first="jt3d.save.v1",second="jt3d.save.slot2",third="jt3d.save.slot3";
  const slot=time=>JSON.stringify({v:1,realm:1,time});
  a.setItem(first,slot(1));a.setItem(second,slot(2));a.setItem("jt3d.slot","1");
  assert(snapshotSlots(bridge,a));assert(restoreSlots(bridge,b));
  assert.equal(b.getItem(first),slot(1));assert.equal(b.getItem(second),slot(2));
  b.setItem(first,slot(7));b.setItem(second,slot(8));b.setItem(third,slot(9));b.setItem("jt3d.slot","3");
  assert(snapshotSlots(bridge,b));a.setItem(second,slot(20));
  assert(!restoreSlots({...bridge,backupSlots:()=>false},a));
  assert.equal(a.getItem(first),slot(1));
  assert(restoreSlots(bridge,a));
  assert.equal(a.getItem(first),slot(7));assert.equal(a.getItem("jt3d.save"),slot(7));
  assert.equal(a.getItem(second),slot(20));assert.equal(a.getItem(third),slot(9));
  assert.equal(a.getItem("jt3d.slot"),"3");assert.equal(backup.before[first],slot(1));
  assert.equal(backup.incoming[second],slot(8));
  assert(snapshotSlots(bridge,a));assert.equal(JSON.parse(previous)[first],slot(7));
  assert.equal(JSON.parse(previous)[second],slot(20));
  console.log("✓ 热更切换、回滚、三卷逐项合并及覆盖前备份");
  file("ArchiveCheck.java",String.raw`
package com.jiutian.xiantu3d;
import java.io.*;
import java.util.zip.*;
class ArchiveCheck {
  interface Test { void run() throws IOException; }
  static void reject(Test test) throws Exception {
    try { test.run(); } catch (IOException expected) { return; }
    throw new AssertionError("应拒绝异常包");
  }
  static void expect(boolean value) { if (!value) throw new AssertionError(); }
  public static void main(String[] a) throws Exception {
    File zip=new File(a[0]), out=new File("valid");
    UpdateArchive.verify(zip,a[1]);
    UpdateArchive.unpack(zip,out);
    expect(UpdateArchive.complete(out));
    expect(new File(out,"cutin/紫微.mp4").isFile());
    expect(UpdateArchive.trustedArtifact(a[2],false) && UpdateArchive.trustedArtifact(a[3],true));
    expect(!UpdateArchive.trustedArtifact(a[2]+"#anything",false));
    expect(!UpdateArchive.trustedArtifact(a[2].replace("https:","http:"),false));
    expect(!UpdateArchive.trustedArtifact(a[2].replace("tcbhls","other"),false));
    expect(UpdateArchive.validVersion(a[4]) && !UpdateArchive.validVersion("../1.1.0-ota.1"));
    reject(()->UpdateArchive.verify(zip,"abcdef"));
    reject(()->UpdateArchive.verify(zip,String.format("%064d",0)));
    reject(()->UpdateArchive.unpack(zip,out));
    try (RandomAccessFile f=new RandomAccessFile(zip,"rw")) { f.seek(10); f.write(7); }
    reject(()->UpdateArchive.verify(zip,a[1]));
    int i=0;
    for(String entry:new String[]{"ok.txt","../escape","C:/escape","..\\escape","dir/../extra","/etc/escape"}) {
      try (ZipOutputStream z=new ZipOutputStream(new FileOutputStream(zip))) {
        if(!entry.equals("ok.txt")) for (String name:new String[]{"index.html","game.js"}) {
          z.putNextEntry(new ZipEntry(name)); z.write(1); z.closeEntry();
        }
        z.putNextEntry(new ZipEntry(entry)); z.write(1); z.closeEntry();
      }
      File stage=new File("temp"+(++i));
      reject(()->UpdateArchive.unpack(zip,stage));
      expect(!new File("escape").exists());
    }
    System.out.println("✓ Android 真正解包、校验拒绝、损坏与非法路径拦截");
  }
}
`);
  const java=path.join(root,"android/app/src/main/java/com/jiutian/xiantu3d/UpdateArchive.java");
  run("javac",["-encoding","UTF-8","-d",tmp,java,"ArchiveCheck.java"]);
  run("java",["-Dfile.encoding=UTF-8","-cp",tmp,"com.jiutian.xiantu3d.ArchiveCheck",zip,meta.otaSha256,meta.otaZipUrl,meta.apkUrl,meta.otaVersion]);
} finally {
  if (path.dirname(tmp)===os.tmpdir() && path.basename(tmp).startsWith("jt-update-")) fs.rmSync(tmp,{recursive:true,force:true});
}
