// 两种版本共用四段数值比较，避免把 ota.10 当成比 ota.2 更早的版本。
const version=/^(\d{1,8})\.(\d{1,8})\.(\d{1,8})(?:-ota\.(\d{1,8}))?$/;
export function compareVersion(a,b) {
  const x=version.exec(a), y=version.exec(b);
  if (!x || !y) return NaN;
  for (let i=1;i<=4;i++) {
    const delta=Number(x[i]||0)-Number(y[i]||0);
    if (delta) return Math.sign(delta);
  }
  return 0;
}

const base="https://github.com/tcbhls/jiutian-xiantu/releases/";
export const sources=[
  "https://raw.githubusercontent.com/tcbhls/jiutian-xiantu/main/jiutian-3d/version.json",
  base+"latest/download/version.json",
  "https://cdn.jsdelivr.net/gh/tcbhls/jiutian-xiantu@main/jiutian-3d/version.json"
];

export function updateRoute(remote,local) {
  const {versionCode:code,minNativeCode:min,versionName:name,otaVersion:ota}=remote||{};
  if (!Number.isSafeInteger(code) || !Number.isSafeInteger(min) || min<1 || code<min || code>2147483647 ||
      typeof name!=="string" || !version.test(name) || name.includes("-") || typeof ota!=="string" ||
      !ota.startsWith(name+"-ota.") || !version.test(ota) || typeof remote.force!=="boolean" ||
      !Array.isArray(remote.changelog) || !remote.changelog.every(x=>typeof x==="string")) throw Error("版本清单格式无效");
  const path=base+"download/v"+name+"/jiutian-3d-";
  const otaOk=remote.otaZipUrl===path+"ota-v"+ota+".zip" || remote.otaZipUrl===path+"ota-v"+name+".zip";
  if (remote.apkUrl!==path+"v"+name+".apk" || !otaOk ||
      typeof remote.otaSha256!=="string" || !/^[a-f\d]{64}$/i.test(remote.otaSha256)) throw Error("缺少可信的更新地址或校验值");
  // 先比较游戏版本，不能因为旧清单需要更高的原生版本就反向覆盖新热更。
  const delta=compareVersion(ota,local.activeOta||local.versionName);
  const native=local.isAndroid && min>local.versionCode;
  if (compareVersion(name,local.versionName)<0 || !(delta>=0) || (!delta && !native)) return "current";
  return !local.isAndroid ? "web" : native ? "apk" : "ota";
}

export function selectManifest(list,local) {
  let best=null;
  for (const candidate of list) {
    try { updateRoute(candidate,local); } catch { continue; }
    const cmp=best?compareVersion(candidate.otaVersion,best.otaVersion):1;
    if (cmp>0 || (!cmp && candidate.versionCode>best.versionCode)) best=candidate;
  }
  if (!best) throw Error("暂未连上更新源，请稍后再试");
  return best;
}

// 全部源共享一个七秒截止时间。镜像可能仍在同步，先到的响应不一定最新。
export async function fetchManifest(local,fetcher=fetch) {
  const stop=new AbortController(), candidates=[];
  let timer;
  const timeout=new Promise(resolve=>{timer=setTimeout(resolve,7000);});
  try {
    await Promise.race([timeout,Promise.allSettled(sources.map(async (source,index)=>{
      const r=await fetcher(source,{cache:"no-store",credentials:"omit",signal:stop.signal});
      if (!r.ok) return;
      const txt=await r.text();
      if (txt.length<=65536 && !stop.signal.aborted) candidates[index]=JSON.parse(txt);
    }))]);
  } finally { clearTimeout(timer);stop.abort(); }
  return selectManifest(candidates,local);
}
