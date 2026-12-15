import app from "../app.json";
import { restoreSlots, snapshotSlots } from "./updater-slots.js";
import { fetchManifest, updateRoute, selectManifest } from "./updater-core.js";

const APP=__APP_VERSION__, OTA=__OTA_VERSION__;
// 打包器核对的原始构建信息须和入口常量一致，拒绝把旧网页贴上新热更版本号。
const build=Object.freeze(app);
const escape=text=>String(text).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const labels={download:"传送新卷",verify:"核验版本与完整性",extract:"展开资源",permission:"请在系统页允许安装",
  install:"已交给系统安装器",ready:"新卷校验通过，重启即可生效"};
const parse=x=>typeof x==="string"?JSON.parse(x):x;

function compatible(info) {
  if (build.versionName!==APP || build.otaVersion!==OTA || build.minNativeCode!==__MIN_NATIVE__) return false;
  return !info.isAndroid || (info.versionCode>=build.minNativeCode &&
    (info.activeOta ? info.activeOta===OTA : info.versionName===APP && info.versionCode===build.versionCode));
}

export function createUpdater(G) {
  const {ui}=G;
  const info=()=>parse(window.JTNative?.getNativeInfo?.()||"{}");
  const validBoot=compatible(info()) && restoreSlots(window.JTNative);
  let requested=0, started=false, checking=false, transferring=false;
  let offer=null, stage="", pct=0, error="";
  const bridge=()=>window.JTNative;
  function local() {
    return {...info(),versionName:APP,activeOta:OTA};
  }
  function keepSlots() {
    if (!validBoot || !started) return false;
    if (G.isPlay() && (G.busy() || G.save()===false)) return false;
    return snapshotSlots(bridge());
  }
  function readyToLeave() {
    if (keepSlots()) return true;
    ui.toast("当前卷尚未安全保存，请稍后再试");
    return false;
  }

  function readNative() {
    return new Promise((resolve,reject)=>{
      const id=++requested;
      function finish(err,data) {
        clearTimeout(timer);
        if (window.__jtVersionManifest===complete) delete window.__jtVersionManifest;
        if (err) reject(err); else resolve(data);
      }
      const timer=setTimeout(()=>finish(Error("检查超时，请稍后再试")),4000);
      function complete(n,json) {
        if (n!==id) return;
        if (!json) return finish(Error("暂未连上更新源，请稍后再试"));
        try { finish(null,parse(json)); } catch { finish(Error("版本清单格式无效")); }
      }
      window.__jtVersionManifest=complete;
      try { bridge().checkVersion(id); } catch { finish(Error("请重新启动后检查更新")); }
    });
  }

  const visible=()=>ui.panelOpen && ui.panel.querySelector("[data-update-sheet]");
  const atTitle=()=>!G.isPlay() && !G.busy() && !ui.panelOpen && !ui.dlgOpen;
  function badge() {
    const host=document.getElementById("title");
    const existing=document.getElementById("jt-update-badge");
    if (!offer) { existing?.remove(); return; }
    if (!host || existing) return;
    const b=document.createElement("button");
    b.id="jt-update-badge"; b.className="op pn"; b.textContent="✦ 仙途新卷";
    b.style.cssText="position:absolute;right:4vw;top:calc(var(--st) + 3vh);background:#e8c479;color:#513016;font-size:clamp(13px,2.6vh,20px)";
    b.onclick=show;
    host.appendChild(b);
  }

  function dismiss() { ui.closePanel(); }
  function restart(saved=false) {
    if (!saved && !readyToLeave()) return;
    if (bridge()?.restart) {
      bridge().restart();
      offer=null; stage=error=""; pct=0; badge();
    } else location.reload();
  }
  function reset() {
    if (transferring) return show();
    ui.openPanel("回到内置版本","<p>解除当前热更并重新启动。已保存的三卷进度将保留。</p>",[
      ["回滚并重启",()=>{
        if (!readyToLeave()) return;
        if (bridge()?.resetOta?.()===false) return ui.toast("更新尚未结束");
        restart(true);
      }],["取消",()=>G.openMenu("设置")]
    ]);
  }
  async function webReload() {
    if (!readyToLeave()) return;
    // 只刷新游戏资源，不清空本地存档和其他站点数据。
    try {
      if (window.caches) for (const key of await caches.keys()) if (key.startsWith("jt3d.")) await caches.delete(key);
      await Promise.all(["./index.html","./game.js"].map(url=>fetch(url,{cache:"reload"})));
    } catch {}
    const url=new URL(location.href);
    url.searchParams.set("release",offer.remote.otaVersion);
    location.replace(url.href);
  }

  function show() {
    if (!offer) return;
    const {remote:r,kind}=offer;
    const size=kind==="apk"?r.apkSizeMb:r.otaSizeMb;
    const track=kind==="web"?"网页资源":kind==="apk"?"系统安装包":"资源热更新";
    const changes=Array.isArray(r.changelog)?r.changelog.slice(0,12):[];
    const title=kind==="ota"?r.otaVersion:r.versionName;
    const status=error||labels[stage]||"";
    let html='<section data-update-sheet style="background:linear-gradient(160deg,#352521,#1a2e30);padding:1em;border:2px solid #9e713c;color:#f7e8c9;box-shadow:inset 0 0 0 3px #28251e">'+
      '<div style="color:#f2c878;letter-spacing:.08em">✦ '+escape(track)+'　'+escape(title)+
      (Number.isFinite(size) && kind!=="web"?" · "+size+" MiB":"")+'</div>'+
      '<div style="margin:.6em 0;border-top:1px solid #ad8951"></div>'+
      changes.map(note=>'<p>◇ '+escape(String(note).slice(0,240))+'</p>').join("")+
      '<div data-stage aria-live="polite">'+escape(status)+'</div>';
    if (transferring || stage==="ready") html+='<progress max="100" value="'+pct+'" style="width:100%;accent-color:#e6b965"></progress>';
    html+="</section>";
    const buttons=[];
    if (stage==="ready") buttons.push(["一键重启",restart]);
    else if (!transferring) buttons.push([kind==="web"?"刷新新卷":kind==="apk"?"下载安装":"立即更新",start]);
    buttons.push([transferring?"后台下载":stage==="ready"?"稍后重启":"稍后再说",dismiss]);
    ui.openPanel("仙途新卷 · 发现更新",html,buttons);
  }

  function progress(n,code) {
    if (!transferring || !offer) return;
    if (n<0) { error=String(code); stage=""; transferring=false; }
    else {
      if (!Object.prototype.hasOwnProperty.call(labels,code)) return;
      stage=code; pct=Math.max(pct,Math.min(100,Math.trunc(n)||0));
      if (stage==="ready" || stage==="install") transferring=false;
    }
    const panel=visible();
    if (!transferring) {
      delete window.__jtOtaProgress;
      if (error) {
        offer=null;badge();
        if (panel) ui.openPanel("仙途新卷 · 更新未完成","<p>"+escape(error)+"</p>",
          [["重新检查",()=>check(true)],["稍后再说",dismiss]]);
        else ui.toast(error);
      } else if (panel) show(); else ui.toast(labels[stage]);
    } else if (panel) {
      panel.querySelector("[data-stage]").textContent=labels[stage]+" · "+pct+"%";
      panel.querySelector("progress").value=pct;
    }
  }
  function start() {
    if (!offer || transferring) return;
    const {remote:r,kind}=offer;
    if (kind==="web") return webReload();
    if (!readyToLeave()) return;
    pct=0; stage="download"; error=""; transferring=true;
    window.__jtOtaProgress=progress;
    show();
    try {
      const ok=kind==="ota"?bridge().applyOta(r.otaZipUrl,r.otaSha256,r.otaVersion):
                             bridge().downloadAndInstallApk(r.apkUrl);
      if (ok===false) progress(-1,"无法开始更新，请重新检查版本。");
    } catch { progress(-1,"本机版本暂不支持，请安装新版客户端。"); }
  }

  async function check(manual=true) {
    if (transferring || stage==="ready") return show();
    if (checking) return;
    checking=true;
    offer=null; badge();
    const panel=ui.panel.querySelector(".body");
    if (manual) ui.toast("正在查阅新卷…");
    try {
      const mine=local();
      const result=mine.isAndroid && bridge()?.checkVersion ? await readNative() : await fetchManifest(mine);
      const remote=selectManifest(Array.isArray(result)?result:[result],mine);
      const kind=updateRoute(remote,mine);
      stage=error=""; pct=0;
      offer=kind==="current"?null:{kind,remote};
      badge();
      if (!offer) {
        if (manual) ui.toast("已是最新版本 · "+mine.activeOta);
      } else if (manual ? panel?.isConnected && ui.panelOpen : atTitle() && mine.skip!==remote.otaVersion) show();
      return kind;
    } catch (err) {
      if (manual) ui.toast(err.message||"无法连接更新源");
    } finally { checking=false; }
  }

  function title() { badge(); }
  // 主线程成功绘制第一帧后才允许确认。超时或版本不合时，原生启动探针负责回滚。
  function bootOk() {
    if (started) return true;
    if (!validBoot || !compatible(info())) return false;
    bridge()?.markBootOk?.();
    started=true;
    if (!bridge() && (navigator.webdriver || /HeadlessChrome/.test(navigator.userAgent))) return true;
    if (bridge()) {
      const mine=local();
      if (mine.pendingOta && mine.pendingOta!==mine.activeOta) {
        offer={kind:"ota",remote:{otaVersion:mine.pendingOta,changelog:["已下载并完成校验。"]}};
        stage="ready"; pct=100; badge();
      }
      document.addEventListener("visibilitychange",()=>{ if (document.hidden) keepSlots(); });
    }
    setTimeout(()=>{ if (atTitle()) check(false); },1200);
    return true;
  }

  function settings(acts) {
    const mine=local();
    const button=(label,fn)=>'<button class="op" data-i="'+(acts.push(fn)-1)+'">'+label+'</button>';
    return '<div class="li"><div>仙途新卷<br><small>'+escape(mine.activeOta)+'</small></div>'+
      button(transferring?"下载进度":stage==="ready"?"重启更新":"检查更新",()=>check(true))+'</div>'+
      (mine.isAndroid?'<div class="li"><div>内置版本 · '+escape(mine.versionCode)+'</div>'+button("重置内置版本",reset)+'</div>':"");
  }
  return {title,bootOk,settings,check};
}
