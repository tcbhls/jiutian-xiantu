/* ==== js/core/save-system.js ==== */
/* 《九天仙途》统一存档系统：迁移、校验、自动滚动备份、导入导出与损坏恢复 */
let svErr=null,svSize=0,LEG=null,impSlot=1;
const SK=i=>"xx"+i;
const SK_AUTO=(i,k)=>k==null?"xxAutoBak"+i:`xxAutoBak${i}_${k}`;
const ld=i=>{try{let s=JSON.parse(localStorage.getItem(SK(i)));return s?mig(s):null}catch(e){return null}};
const ldAuto=i=>{
  try{
    let cands=[];
    for(let k=0;k<3;k++){let raw=localStorage.getItem(SK_AUTO(i,k));if(raw)try{let s=mig(JSON.parse(raw));cands.push(s)}catch(_){}}
    if(cands.length){cands.sort((a,b)=>(b.lastSeen||0)-(a.lastSeen||0));return cands[0]}
    let s=JSON.parse(localStorage.getItem(SK_AUTO(i)));return s?mig(s):null
  }catch(e){return null}
};
const lg=()=>{try{return+localStorage.getItem("xxL")||0}catch(e){return 0}};
const ldD=i=>{try{let d=JSON.parse(localStorage.getItem("xxD"+i));if(d&&d.G){d.G=mig(d.G);return d}}catch(e){}return null};

/* 统一存档迁移（兼容 v1/v2/v3/优化版 及未来更高版本存档） */
function mig(s){
  if(!s||typeof s!="object"||Array.isArray(s))throw"不是存档对象";
  if(typeof s.n!="string"||!s.n.trim())throw"缺少角色名";
  const N=(v,d,lo=0,hi=1e300)=>{v=+v;return Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):d};
  const O=v=>v&&typeof v=="object"&&!Array.isArray(v)?v:{};
  const fsv=+s.sv||0,fut=fsv>SCHEMA;
  if(fut)s._futureSv=Math.max(+s._futureSv||0,fsv);

  s.n=s.n.slice(0,24);s.ascended=s.ascended||(+s.lv>=36)?1:0;s.lv=Math.floor(N(s.lv,0,0,s.ascended?47:35));s.x=N(s.x,0);s.m=Math.floor(N(s.m,0));s.g=Math.floor(N(s.g,0));
  if(!(s.r in ROOTS))s.r="伪灵根";if(!(s.o in ORG))s.o=Object.keys(ORG)[0];
  let st=O(s.s);s.s={悟性:N(st.悟性,8),根骨:N(st.根骨,5),机缘:N(st.机缘,5),道心:N(st.道心,10),魅力:N(st.魅力,6)};
  if(typeof s.con!="string"||(!CONSTITUTIONS[s.con]&&!(typeof AWAKENED_CONS!="undefined"&&AWAKENED_CONS[s.con])))s.con="凡胎俗骨";
  /* 若旧档未记录流派，按灵根/出身自动推断初始流派 */
  if(typeof s.path!="string"||!PATHS[s.path]){
    s.path=s.r=="金灵根"?"剑修":s.r=="火灵根"||s.r=="雷灵根"?"法修":s.r=="土灵根"?"体修":s.r=="木灵根"?"丹修":s.o=="魔道遗孤"?"魔修":"剑修";
  }
  if(!L_[s.loc])s.loc="青云镇";

  let iv=O(s.inv);s.inv={};if(fut)s._futureInv=O(s._futureInv);
  for(const k in iv){let v=Math.floor(N(iv[k],0));if(v>0){if(/^([hocq]:[0-8]|d:[^:]+:[0-8])$/.test(k))s.inv[k]=v;else if(fut)s._futureInv[k]=v}}
  let rawTc=Array.isArray(s.tc)?s.tc:[];
  if(fut){let unk=rawTc.filter(t=>typeof t=="string"&&!T[t]);if(unk.length)s._futureTc=unk}
  s.tc=rawTc.filter((t,i,a)=>T[t]&&a.indexOf(t)==i);
  if(!s.tc.length)s.tc=[TS[s.r]||"御剑术"];
  /* 补齐初始流派起手技（仅当玩家尚未拥有任何该流派起手技时） */
  (PATHS[s.path].startSkills||[]).forEach(sk=>{if(T[sk]&&!s.tc.includes(sk))s.tc.push(sk)});

  let rp=O(s.rp);s.rp={};["正道","魔道","妖族","佛门"].forEach(k=>s.rp[k]=N(rp[k],0,-1e9));
  for(const k in rp)if(!(k in s.rp))s.rp[k]=N(rp[k],0,-1e9);
  s.f=O(s.f);s.tm=O(s.tm);s.npc=O(s.npc);s.qs=O(s.qs);s.lk=O(s.lk);s.bc=O(s.bc);s.as=O(s.as);s.tbw=O(s.tbw);
  s.tbk=O(s.tbk);for(const k in s.tbk)if(!T[k]||!["a","b"].includes(s.tbk[k]))delete s.tbk[k];
  s.recipes=(Array.isArray(s.recipes)?s.recipes:[]).filter(r=>typeof r=="string"&&RECIPES[r]);
  let ec=O(s.econ);s.econ={in:N(ec.in,0),out:N(ec.out,0),by:O(ec.by)};
  s.orders=s.orders&&typeof s.orders=="object"?s.orders:{y:-1,loc:"",list:[]};
  s.shopStock=s.shopStock&&typeof s.shopStock=="object"?s.shopStock:{y:-1,loc:"",list:[]};
  s.wSeed=Number.isFinite(+s.wSeed)?((+s.wSeed)>>>0):135792468;
  s.npcSim=O(s.npcSim);
  s.worldEvents=Array.isArray(s.worldEvents)?s.worldEvents.filter(w=>w&&w.id&&w.loc):[];
  s.worldHist=Array.isArray(s.worldHist)?s.worldHist.slice(-50):[];
  s.weClaimed=O(s.weClaimed);
  s.weSeq=Math.floor(N(s.weSeq,1,1));
  s.locMod=O(s.locMod);
  if(s.dayNight!=="深夜"&&s.dayNight!=="白昼")s.dayNight="白昼";

  const okG=g=>{
    if(!g||typeof g!="object"||!["w","a","b"].includes(g.s))return null;
    g.t=Math.floor(N(g.t,0,0,8));g.q=Math.floor(N(g.q,0,0,3));g.v=N(g.v,1);g.b=N(g.b,g.v);
    g.e=Math.floor(N(g.e,0,0,20));g.l=Math.floor(N(g.l,0,0,9));
    if(typeof g.n!="string")g.n="无名法器";
    if(g.u!=null&&!ART[g.u])delete g.u;
    if(g.set&&!GEAR_SETS[g.set])delete g.set;
    if(g.gem&&!GEMS[g.gem])delete g.gem;
    g.af=(Array.isArray(g.af)?g.af:[]).filter(x=>x&&typeof x.k=="string"&&Number.isFinite(+x.v)&&+x.v>0).map(x=>({k:x.k,v:+x.v}));
    return g;
  };
  let eq=O(s.eq);s.eq={w:okG(eq.w),a:okG(eq.a),b:okG(eq.b)};
  s.gear=(Array.isArray(s.gear)?s.gear:[]).map(okG).filter(Boolean);
  s.own=(Array.isArray(s.own)?s.own:[]).filter(i=>Number.isInteger(i)&&ART[i]);
  if(s.ms!=null&&!MS[s.ms])s.ms=null;if(s.ms===undefined)s.ms=null;s.af=N(s.af,0);s.k=Math.floor(N(s.k,0));s.buff=0;
  s.log=(Array.isArray(s.log)?s.log:[]).filter(x=>Array.isArray(x)&&typeof x[0]=="string").map(x=>[x[0],typeof x[1]=="string"?x[1]:""]).slice(-120);
  s.bio=Array.isArray(s.bio)?s.bio.filter(x=>x&&typeof x.t=="string").slice(-80):[];
  ["tb","sn","ax","fx","zd","sc","st","lb","xr","hp","mp"].forEach(k=>s[k]=N(s[k],k=="hp"||k=="mp"?1:0));
  s.tw=Math.floor(N(s.tw,0,0,100));s.lastSeen=N(s.lastSeen,0);
  if(Array.isArray(s.tbr))s.tbr=s.tbr;s.tby=N(s.tby,0);
  let zf=O(s.zf);s.zf={};if(fut)s._futureZf=O(s._futureZf);
  for(const k in zf){if(FM[k])s.zf[k]=N(zf[k],0);else if(fut)s._futureZf[k]=zf[k]}
  if(s.customSect&&typeof s.customSect=="object")restoreCustomSect(s.customSect);else delete s.customSect;
  if(s.sectSim&&typeof s.sectSim!="object")s.sectSim=null;
  s.pets=Array.isArray(s.pets)?s.pets.filter(p=>p&&p.id&&p.n):[];
  if(s.reincTalent&&typeof REINC_TALENTS!="undefined"&&!REINC_TALENTS[s.reincTalent])delete s.reincTalent;
  s.titles=(Array.isArray(s.titles)?s.titles:[]).filter(t=>typeof TITLES!="undefined"&&TITLES[t]);
  if(s.curTitle&&(typeof TITLES=="undefined"||!TITLES[s.curTitle]||!s.titles.includes(s.curTitle)))delete s.curTitle;
  s.mainStory=s.mainStory&&typeof s.mainStory=="object"?s.mainStory:{vol:1,done:{},choices:{},ended:null};
  if(typeof s.sectName!="string")s.sectName="青云宗";
  if(s.f.sect){let mxR=(SECTS[s.sectName]||SECTS["青云宗"]).ranks.length-1;s.sr=Math.floor(N(s.sr,1,0,mxR))}
  if(Array.isArray(s.nemesis))s.nemesis=s.nemesis;
  s.killedNpcs=Array.isArray(s.killedNpcs)?s.killedNpcs:[];
  if(s.zs&&!(s.zs.id in FM&&L_[s.zs.loc]))s.zs=null;
  if(s.zc&&!(s.zc.id in FM))s.zc=null;
  if(s.df&&!L_[s.df.loc])s.df=null;
  if(s.df){s.df.rooms=O(s.df.rooms);s.df.plots=Array.isArray(s.df.plots)?s.df.plots:[]}
  if(s.dgn&&typeof s.dgn!="object")s.dgn=null;
  if(s.e&&!(s.e.n&&Number.isFinite(+s.e.hp)&&Number.isFinite(+s.e.mh)&&Number.isFinite(+s.e.at)&&Number.isFinite(+s.e.df)))s.e=null;
  s.slot=[1,2,3].includes(+s.slot)?+s.slot:1;
  s.sv=Math.max(SCHEMA,+s._futureSv||0);
  return s;
}

function sv(){
  if(!G)return false;
  if(G._svTimer){clearTimeout(G._svTimer);G._svTimer=null}
  try{
    /* 存档瘦身：日志仅保留最近80条持久化，避免存档无限膨胀 */
    if(Array.isArray(G.log)&&G.log.length>80)G.log=G.log.slice(-80);
    /* 每10个游戏月或每5分钟轮换3份自动滚动备份，先校验再写入 */
    try{
      let prevRaw=localStorage.getItem(SK(G.slot));
      if(prevRaw&&prevRaw.length>20){
        let nowT=Date.now(),lastM=+G._bakAtM||-99,lastT=+G._bakAtT||0;
        if((G.m-lastM)>=10||(nowT-lastT)>=300000){
          let parsed=mig(JSON.parse(prevRaw));
          if(parsed){
            let idx=(+localStorage.getItem("xxBakIdx"+G.slot)||0)%3;
            localStorage.setItem(SK_AUTO(G.slot,idx),prevRaw);
            localStorage.setItem("xxBakIdx"+G.slot,String((idx+1)%3));
            localStorage.setItem(SK_AUTO(G.slot),prevRaw);
            G._bakAtM=G.m;G._bakAtT=nowT;
          }
        }
      }
    }catch(_){}
    G.sv=Math.max(SCHEMA,G._futureSv||0);
    G.lastSeen=Date.now();
    let j=JSON.stringify(G);
    localStorage.setItem(SK(G.slot),j);
    if((localStorage.getItem(SK(G.slot))||"").length!==j.length)throw new Error("写入后回读不一致");
    svSize=j.length;svErr=null;return true;
  }catch(e){
    let m=/quota/i.test((e&&e.name||"")+(e&&e.message||""))?"浏览器本地存储空间已满":(e&&e.message)||String(e);
    if(svErr!==m){svErr=m;try{G.log.push(["【存档失败】"+m+"。当前进度没有写入本机！请到 更多→存档 导出存档代码备份，或清理其他存档槽。","r"])}catch(_){}}
    return false;
  }
}

const exp=()=>btoa(unescape(encodeURIComponent(JSON.stringify(G))));

function impUI(){
  $("#pn").innerHTML=`<div class="cd">粘贴存档代码，或直接选择本地 <code>.json</code> 存档文件导入（原有存档会先备份为“导入前备份”）：<textarea id="ex"></textarea><div style="margin-top:6px"><input id="impFile" type="file" accept=".json,application/json,text/plain" style="width:100%" onchange="(function(el){var f=el.files&&el.files[0];if(!f)return;var rd=new FileReader();rd.onload=function(){var tx=$('#ex');if(tx)tx.value=String(rd.result||'');};rd.readAsText(f);})(this)"></div></div>`;
  AB([1,2,3].map(i=>{let o=ld(i);return["导入到槽"+i+(o?"（覆盖"+o.n+"）":"（空）"),()=>{impSlot=i;imp(i)}]}).concat([["返回",home]]));
}

function imp(to){
  let raw=($("#ex")&&$("#ex").value||"").trim(),s;
  if(!raw)return alert("请先粘贴存档代码或选择 .json 存档文件");
  try{
    if(raw.startsWith("{"))s=JSON.parse(raw);
    else s=JSON.parse(decodeURIComponent(escape(atob(raw))));
  }catch(e){return alert("存档代码/文件无法解析")}
  try{s=mig(s)}catch(e){return alert("存档代码无效："+e)}
  let tgt=to||(G?G.slot:impSlot)||1,old=ld(tgt);
  if(old&&!confirm("将「"+s.n+"」导入到槽"+tgt+"，覆盖「"+old.n+"」。原档会备份为“导入前备份”，确定？"))return;
  try{let o=localStorage.getItem(SK(tgt));if(o)localStorage.setItem("xxB"+tgt,o)}catch(e){}
  let prev=G;s.slot=tgt;G=s;
  if(!sv()){let m=svErr;G=prev;svErr=null;alert("写入失败："+m+"。当前进度未改变。");return prev?ui():home()}
  cur=null;dg=null;tab=0;L("已导入存档到槽"+tgt+"。","g");offlineCheck();ui();
}

function badUI(i,raw){
  let bak=ldAuto(i);
  $("#pn").innerHTML=`<div class="cd"><b class="r">槽${i}存档已损坏，无法读取</b><br><small>${bak?`检测到自动备份（${bak.n} · ${R[Math.min(8,bak.lv>>2)]}${S[bak.lv%4]}），可一键恢复！`:"下方是原始数据，可复制保存后再清理此槽。"}</small><textarea id="ex">${raw.replace(/</g,"&lt;")}</textarea></div>`;
  let a=[];
  if(bak)a.push(["从自动备份恢复",()=>{G=bak;G.slot=i;sv();tab=0;L("【存档恢复】已从自动备份恢复进度。","g");ui()}]);
  a.push(["清空此槽",()=>{if(confirm("确定清空槽"+i+"？")){try{localStorage.setItem("xxB"+i,raw);localStorage.removeItem(SK(i))}catch(e){}home()}}],["返回",home]);
  AB(a);
}

window.JT.Core.Save={SK,ld,ldAuto,lg,ldD,mig,sv,exp,impUI,imp,badUI};
