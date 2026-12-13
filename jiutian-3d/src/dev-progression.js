// 调试能力的唯一收口。预设建档只修改传入数据，实机操作另外刷新玩家和界面。
import { REALMS } from "./data.js";
import { ensureEquip, EQUIP } from "./equip.js";
import { MOVE_ARTS } from "./movement-arts.js";
import { GONGFA } from "./gongfa.js";
import { ITEMS, bagAdd } from "./items.js";
import { SPECIES } from "./pets.js";
import { RANKS, sectInit } from "./sect.js";
import { freeUpgrade, unlocked } from "./dev-rules.js";

const arts=["sword","saber","gourd","mage","body","rod"];
export const sandbox=["sandbox_all","👑 终极全解锁毕业沙盒档","化神圆满 · 六阶鸿蒙棒 · 十大神兵 · 全功法身法化境 · 七灵兽 · 五章全图 · 自由养成"];
export function setArts(s,lv) {
  if(lv!=null && lv!==1 && lv!==3) return;
  // 原地解锁只补缺；只有主动选择一重时才重置已经练好的功法与身法。
  if(lv!=null) (s.dev ||= {}).practiceShadow=lv===1;
  const levels=(lib,learned)=>Object.fromEntries(Object.keys(lib).map(id=>[id,lv ?? learned?.[id] ?? 1]));
  s.gf=levels(GONGFA,s.gf);
  s.moveArts=levels(MOVE_ARTS,s.moveArts);
  for(const key of arts) s.flags["art_"+key]=1;
  s.flags.gotS2=s.flags.gotS3=1;
}
export function stockGear(s) {
  s.ruyi ||= 1;
  ensureEquip(s);
  // 不借用逐件装备的副作用，空着的法器槽也保持不变。
  s.gear=[...new Set([...s.gear,...Object.keys(EQUIP)])];
}
function unlock(s,lv,roster,graduate) {
  Object.assign(s.dev ||= {},{freeUpgrade:true,fullUnlock:true,homeAccess:true});
  s.realm=REALMS.length-1; s.xp=REALMS[s.realm].need;
  for(const r of REALMS.slice(0,-1)) if(r.gate) s.flags["gate_"+r.gate]=1;
  s.flags.fly=1;
  if(graduate) s.ruyi=6;
  stockGear(s); setArts(s,lv);
  s.coin+=99999;
  for(const id in ITEMS) if(ITEMS[id].cat!=="b") bagAdd(s,id,99);
  s.pets ||= [];
  for(const sp of Object.keys(SPECIES)) {
    let pet=s.pets.find(p=>p.sp===sp);
    if(!pet) { pet={sp,lv:1,exp:0,stage:0}; s.pets.push(pet); }
    if(graduate) Object.assign(pet,{lv:15,stage:2});
  }
  if (graduate) s.petOn=0;
  for(const id of roster) {
    s.fav[id]=Math.max(s.fav[id]||0,180);
    if(s.dust) { s.dust.met[id]=1; s.dust.cold[id]=0; }
  }
  ensureEquip(s);
}
export function graduateSave(G) {
  const s=G.newSave();
  // 五章通关只用于独立毕业档；原地解锁不覆盖任务、道侣或善恶裁决。
  Object.assign(s,{time:600,hp:9999,mp:9999,q:{sq_ruyi:"done"},eq:{w:"w_ruyi",a:"a_zhenyue",b:"b_qingyun_seal"}});
  Object.assign(s.flags,{chapter1:1,chapter2:1,chapter3:1,chapter4:1,chapter5:1,
    ycs:1,bossDead:1,smDead:1,ironDead:1,master:1,duelWon:1,cellarMet:1,sxcIdRuyi:1,
    penglaiOpen:1,seaArrived:1,ayEyeCured:1,c3_bond:"friend",c3_kun:"saved",c3_reef:"array",
    c4_star:"nine_palace",c4_han:"exposed",c4_tide:"hero_zdc",ninePalaceLore:1,
    c5Li:"law",c5Seals:7,c5Core:1,c5Grade:"九天护道真仙",c5Alive:14,c5Total:14,c5Gate:100});
  Object.assign(sectInit(s),{joined:1,rank:RANKS.length-1,st:99999,sc:99999});
  unlock(s,3,G.RD.catalog(),true);
  s.slots={q:null,e:null,u:"gf_mage_thunder"};
  return s;
}

export function createProgression(G,dev) {
  const isFree=()=>freeUpgrade(G.S);
  Object.defineProperty(dev,"freeUpgrade",{enumerable:true,get:isFree,set:on=>{
    if (G.S) (G.S.dev ||= {}).freeUpgrade=on===true;
  }});
  function sync(full=false,refill=false) {
    const {S,P}=G;
    ensureEquip(S); P.xp=S.xp;
    if(refill) { G.MA.reset(true); G.MA.refill(); }
    G.applyRealm(full); G.refreshHud(); G.save();
  }
  function toggle(on=!isFree()) {
    dev.freeUpgrade=on;
    if (G.mapId==="abode") (G.S.dev ||= {}).homeAccess=true;
    G.HOME.sync(); sync();
    return isFree();
  }
  function unlockAll(lv=null) {
    if(!G.S || G.busy() || ![null,1,3].includes(lv)) return;
    unlock(G.S,lv,G.RD.catalog(),false);
    G.refreshNpcs();
    if(G.mapId!=="abode") G.HOME.sync();
    sync(true,true);
    G.ui.toast("原地解锁 · 五章全图、全装备、七灵兽与红尘名册");
  }
  function train(lv) {
    dev.freeUpgrade=true;
    setArts(G.S,lv); sync(false,true);
    G.ui.toast(lv===1?"全功法、身法回到一重":"全功法、身法三重化境");
  }
  function realm(n) {
    const {S}=G;
    if(!Number.isInteger(n) || !REALMS[n]) return;
    if(G.mapId==="abode") (S.dev ||= {}).homeAccess=true;
    S.realm=n; S.xp=0; S.flags.capToast=0;
    for(const [i,r] of REALMS.entries()) if(r.gate && i<REALMS.length-1) {
      if(n>i) S.flags["gate_"+r.gate]=1;
      else delete S.flags["gate_"+r.gate];
    }
    G.HOME.sync(); sync(true); G.ui.toast("境界 · "+REALMS[n].n);
  }
  function movement(id,lv) {
    if(!Object.hasOwn(MOVE_ARTS,id) || ![1,2,3].includes(lv)) return;
    const {S}=G;
    if(id==="ma_shadow") (S.dev ||= {}).practiceShadow=lv===1;
    S.moveArts[id]=lv; S.moveSlot=id; sync(false,true);
  }
  return {isFree,unlocked:()=>unlocked(G.S),setFree:toggle,unlockAll,train,realm,movement};
}
