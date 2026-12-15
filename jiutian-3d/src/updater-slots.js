// WebView 通常共享 file:// 存储；部分内核会按入口路径隔离。每卷独立合并，不让旧入口覆盖新进度。
const keys=["jt3d.save.v1","jt3d.save.slot2","jt3d.save.slot3"];
const legacy="jt3d.save", current="jt3d.slot", metaKey="jt3d.transfer.v1";
const all=[...keys,legacy,current];
const capture=db=>Object.fromEntries(all.map(k=>[k,db.getItem(k)]));
function parse(text) { try { return JSON.parse(text); } catch { return null; } }
function valid(text) {
  const s=parse(text);
  return s && typeof s==="object" && !Array.isArray(s) && (s.v==null||s.v===0||s.v===1) &&
    Number.isFinite(+s.realm) && Number.isFinite(Number(s.time??0)) ? s : null;
}
function raw(data,k) {
  return k===keys[0] && !valid(data[k]) && valid(data[legacy]) ? data[legacy] : data[k];
}
// 指纹只用于辨认本地是否又写入了新进度，不作安全校验。
function stamp(text) {
  let h=2166136261;
  if (!text) return "-";
  for (let i=0;i<text.length;i++) h=Math.imul(h^text.charCodeAt(i),16777619);
  return text.length+":"+h;
}
function remember(db,seq,data) {
  db.setItem(metaKey,JSON.stringify({seq,marks:keys.map(k=>stamp(raw(data,k)))}));
}
function saveBackup(bridge,db,before,incoming) {
  const packed=JSON.stringify({before,incoming});
  if (bridge.backupSlots) return bridge.backupSlots(packed)!==false;
  db.setItem("jt3d.transfer.recovery",packed);
  return true;
}

export function restoreSlots(bridge,db) {
  if (!bridge?.previousSlots) return true;
  try {
    db ||= localStorage;
    const incoming=parse(bridge.previousSlots());
    if (!incoming) return true;
    const before=capture(db), result={...before};
    const local=parse(db.getItem(metaKey));
    const seq=Number(incoming.seq)||0, last=Number(local?.seq)||0;
    let conflict=false;
    for (const [i,k] of keys.entries()) {
      const text=raw(incoming,k), previous=raw(before,k);
      const src=valid(text), dst=valid(previous);
      if (!src) continue;
      if (previous && previous!==text) conflict=true;
      // 有本地未同步的写入时以本地为准；旧版无世代号时取有效的较长游戏时间。
      const same=local?.marks?.[i]===stamp(previous);
      const newer=last ? same && seq>last : (Number(src.time)||0)>(Number(dst?.time)||0);
      if (!dst || newer || previous===text) {
        result[k]=text;
        if (!i) result[legacy]=text;
      }
    }
    if (seq>=last && /^[123]$/.test(incoming[current]) && valid(result[keys[Number(incoming[current])-1]]))
      result[current]=incoming[current];
    if (conflict && !saveBackup(bridge,db,before,incoming)) return false;
    const changed=all.filter(k=>result[k]!==before[k]);
    try {
      for (const k of changed) db.setItem(k,result[k]);
      remember(db,Math.max(seq,last),result);
    } catch {
      for (const k of changed) {
        if (before[k]==null) db.removeItem(k);
        else db.setItem(k,before[k]);
      }
      return false;
    }
    return true;
  } catch { return false; }
}

export function snapshotSlots(bridge,db) {
  if (!bridge?.keepSlots) return true;
  try {
    db ||= localStorage;
    const data=capture(db);
    if (keys.some(k=>raw(data,k)!=null && !valid(raw(data,k)))) return false;
    const seq=Math.max(Date.now(),(parse(db.getItem(metaKey))?.seq||0)+1);
    if (bridge.keepSlots(JSON.stringify({...data,seq}))===false) return false;
    remember(db,seq,data);
    return true;
  } catch { return false; }
}
