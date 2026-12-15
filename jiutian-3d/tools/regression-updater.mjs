// 在真实设置菜单中点击更新，模拟安卓的异步桥，不访问公网、不重启浏览器。
export async function updater({j,G,ui,ok,start,settle}) {
  await start(); j.tick(.016,true);
  const old=window.JTNative, calls=[];
  const base="https://github.com/tcbhls/jiutian-xiantu/releases/download/v2.0.0/";
  const remote={
    versionName:"2.0.0",versionCode:200,otaVersion:"2.0.0-ota.7",minNativeCode:110,
    force:false,changelog:["首条 <b data-injection>不解析</b>","第二条"],
    otaZipUrl:base+"jiutian-3d-ota-v2.0.0.zip",otaSha256:"2a".repeat(32),
    apkUrl:base+"jiutian-3d-v2.0.0.apk",apkSizeMb:5.84
  };
  let code=110,reply=remote;
  const click=name=>{
    const b=[...ui.panel.querySelectorAll("button")].find(b=>b.textContent.includes(name));
    if (!b) throw Error("更新菜单缺少 "+name);
    b.click();
  };
  window.JTNative={
    getNativeInfo:()=>JSON.stringify({isAndroid:true,versionName:"1.1.0",versionCode:code,activeOta:""}),
    checkVersion:id=>queueMicrotask(()=>window.__jtVersionManifest(id,JSON.stringify(reply))),
    applyOta:(...a)=>{ calls.push(["ota",...a]); return true; },
    downloadAndInstallApk:url=>{ calls.push(["apk",url]); return true; },
    resetOta:()=>{calls.push(["reset"]);return true;},
    restart:()=>calls.push(["restart"])
  };
  try {
    j.openMenu("设置"); click("检查更新"); await settle();
    ok(ui.panel.querySelector("[data-update-sheet]") && !ui.panel.querySelector("[data-injection]") &&
      ui.panel.textContent.includes("2.0.0-ota.7"),"更新卷轴和变更说明转义");
    click("立即更新");
    ok(calls.length===1 && calls[0][1]===remote.otaZipUrl && calls[0][2]===remote.otaSha256 &&
      calls[0][3]===remote.otaVersion,"把清单的完整 SHA-256 传给原生");
    window.__jtOtaProgress(52,"download");
    ok(ui.panel.querySelector("progress")?.value===52,"热更进度");
    window.__jtOtaProgress(-1,"SHA-256 不一致");
    ok(!window.__jtOtaProgress && !ui.panel.textContent.includes("一键重启") && calls.length===1,"校验失败时禁止重启");
    ok(!document.getElementById("jt-update-badge") && !ui.panel.textContent.includes("立即更新"),"校验失败清空旧下载入口");
    click("稍后再说");
    reply=[{...remote,otaVersion:"2.0.0-ota.1"},{...remote,otaVersion:"2.0.0-ota.9",otaSha256:""},remote];
    j.openMenu("设置");click("检查更新");await settle();
    ok(ui.panel.textContent.includes("2.0.0-ota.7"),"多源取最新完整有效清单");
    click("稍后再说");
    reply=null;
    j.openMenu("设置");click("检查更新");await settle();
    ok(!document.getElementById("jt-update-badge"),"再次检测失败不会复用上次清单");
    reply=remote;
    j.openMenu("设置");click("重置内置版本");click("回滚并重启");
    ok(calls.at(-2)[0]==="reset" && calls.at(-1)[0]==="restart","手动回滚后重启");
    code=26;
    j.openMenu("设置");click("检查更新");await settle();click("下载安装");
    ok(calls.at(-1)[0]==="apk" && calls.at(-1)[1]===remote.apkUrl,"版本过低转交系统安装器");
    window.__jtOtaProgress(100,"install"); click("稍后再说");
    code=110;
    j.openMenu("设置");click("检查更新");await settle();click("立即更新");
    window.__jtOtaProgress(95,"verify");window.__jtOtaProgress(97,"extract");window.__jtOtaProgress(100,"ready");
    click("一键重启");
    ok(calls.at(-1)[0]==="restart" && !window.__jtOtaProgress && !window.__jtVersionManifest,"校验完成允许重启且卸载回调");
  } finally {
    ui.closePanel();
    if (old) window.JTNative=old; else delete window.JTNative;
  }
}
