// 一卷保留两个历史入口，切换指针与写入分离，失败不改变当前卷。
const keys = [null,"jt3d.save.v1","jt3d.save.slot2","jt3d.save.slot3"];
const current = "jt3d.slot";
export const validSlot = n => Number.isInteger(n) && n>=1 && n<=3;
export function activeSlot() {
  try { const n=Number(localStorage.getItem(current)); if (validSlot(n)) return n; } catch {}
  return 1;
}
export function readSlot(n=activeSlot()) {
  if(!validSlot(n)) return null;
  try { return localStorage.getItem(keys[n]) ?? (n===1 ? localStorage.getItem("jt3d.save") : null); }
  catch { return null; }
}
export function writeSlot(n=activeSlot(),s,activate=false) {
  if(!validSlot(n)) return false;
  try {
    const data=JSON.stringify(s), before=localStorage.getItem(keys[n]);
    localStorage.setItem(keys[n],data);
    if (activate) {
      try { localStorage.setItem(current,String(n)); }
      catch {
        if (before==null) localStorage.removeItem(keys[n]); else localStorage.setItem(keys[n],before);
        return false;
      }
    }
    if(n===1) try { localStorage.setItem("jt3d.save",data); } catch {}
    return true;
  } catch { return false; }
}
