import { activeSlot, readSlot, writeSlot, validSlot } from "./slot-storage.js";
import { load, migrateSave, newSave } from "./save-state.js";
import { ensureEquip } from "./equip.js";
import { REALMS } from "./data.js";
import { record } from "./runtime.js";

const names=["","存档一","存档二","存档三"];
function parseCode(raw) {
  if (typeof raw!=="string" || raw.length>2000000) return null;
  try {
    const data=JSON.parse(raw,(key,v)=>{
      if (["__proto__","prototype","constructor"].includes(key) || /[<>&"']/.test(key) ||
          (typeof v==="string" && /[<>]/.test(v)) || (typeof v==="number" && !Number.isFinite(v)))
        throw Error("存档格式不兼容");
      return v;
    });
    if(!record(data) || (data.v!=null && ![0,1].includes(data.v)) ||
        !("realm" in data && ("hp" in data || "name" in data || record(data.flags)))) return null;
    return migrateSave(data);
  } catch { return null; }
}
function describe(s) {
  const chapter=[5,4,3,2,1].find(n=>s.flags["chapter"+n])||0;
  return s.name+" · "+REALMS[s.realm].n+" · "+(chapter===5?"五章已通关":"第"+(chapter+1)+"章")+
    " · "+Math.floor(s.time/3600)+"时"+Math.floor(s.time/60%60)+"分"+Math.floor(s.time%60)+"秒";
}

export function createSlots(G) {
  const {ui}=G;
  const fail=msg=>{ ui.toast(msg); return false; };
  // 旧式装备表由当前存档驱动；预览别卷不得污染本卷棍法、器灵或数值。
  function preview(read) {
    try { return read(); }
    finally { if(G.S) ensureEquip(G.S); }
  }
  const decode=raw=>preview(()=>parseCode(raw));
  function flush() { return !G.isPlay() || (!G.busy() && G.save()); }
  function code(n) {
    if (!validSlot(n) || (activeSlot()===n && !flush())) return "";
    return readSlot(n)||"";
  }
  async function select(n,action="load",raw="",created=null) {
    if(!validSlot(n) || !["load","new","import"].includes(action) || G.busy()) return false;
    const input=action==="import" ? decode(raw) : null;
    if(action==="import" && !input) return fail("存档码无效，原卷未改动");
    if(!flush()) return fail("当前卷未能保存，请检查空间");
    const next=action==="new"?(created||newSave()):input||preview(()=>load(n));
    if(!next) return fail("此卷无法读取，请导入备份");
    if(action!=="load" && readSlot(n) && !confirm("将覆盖"+names[n]+"，是否继续？")) return false;
    if(!writeSlot(n,next,true)) return fail("没有足够的存储空间，切换已取消");
    ui.closePanel();
    await G.begin(next);
    return true;
  }
  function transfer(n,out) {
    const raw=out?code(n):"";
    if(out&&!raw) return fail("未能导出此卷");
    const copy=async()=>{
      field.focus(); field.select();
      try { await navigator.clipboard.writeText(raw); ui.toast("已复制存档码"); }
      catch {
        try { if(document.execCommand("copy")) return ui.toast("已复制存档码"); } catch {}
        ui.toast("已全选，请长按复制");
      }
    };
    const paste=async()=>{
      try { field.value=await navigator.clipboard.readText(); }
      catch { field.focus(); ui.toast("请在框内长按粘贴"); }
    };
    const body=ui.openPanel(names[n]+(out?" · 导出":" · 恢复"),
      '<div class="sub">'+(out?"复制整段文字，在另一台设备导入。":"粘贴完整存档码。导入后将进入此卷。")+
      '</div><textarea aria-label="存档码" spellcheck="false" style="width:100%;height:32vh;padding:10px;color:#f8e7bc;background:#171d1f;border:1px solid #89724d;user-select:text;-webkit-user-select:text;touch-action:pan-y;font-size:16px"></textarea>',
      [out?["复制存档码",copy]:["粘贴",paste],...out?[]:[["导入此卷",()=>select(n,"import",field.value)]],["返回",open]]);
    const field=body.querySelector("textarea");
    field.value=raw; field.readOnly=out;
    if(!out) field.focus();
  }
  function open() {
    if(!flush()) return fail("当前卷保存失败，请检查空间");
    const title=document.querySelector("#title");
    if (!G.isPlay()) title.style.visibility="hidden";
    const acts=[], btn=(text,fn)=>'<button class="op" data-i="'+(acts.push(fn)-1)+'">'+text+'</button>';
    let body="";
    for(let n=1;n<=3;n++) {
      const s=preview(()=>load(n));
      body+='<div class="li"><div><b>'+names[n]+(n===activeSlot()?" · 当前":"")+'</b><div class="sub">'+
        (s?describe(s):readSlot(n)?"数据异常 · 可导出备份":"尚无记录")+
        '</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">'+
        (s?btn("进入",()=>select(n)):"")+btn("新建",()=>G.ZW.newGame(s=>select(n,"new","",s)))+
        (readSlot(n)?btn("导出",()=>transfer(n,true)):"")+btn("导入",()=>transfer(n,false))+"</div></div></div>";
    }
    ui.openPanel("仙途三卷",body,[["返回",()=>{ui.closePanel(); if(G.isPlay()) G.openMenu("设置");}]],null,acts);
  }
  function menu(name,acts) {
    if(name!=="设置") return "";
    return '<div class="li"><div>仙途三卷 · '+names[activeSlot()]+'<div class="sub">独立进度 · 跨端备份与恢复</div></div>'+
      '<button class="op" data-i="'+(acts.push(open)-1)+'">存档管理</button></div>';
  }
  return {active:activeSlot,open,menu,code,select,decode};
}
