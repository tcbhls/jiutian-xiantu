/* ==== js/core/event-system.js ==== */
/* 《九天仙途》统一事件调度、按钮注册与外部模块钩子 */
let PA=[],seenLc=0;
const act=f=>(PA.push(f),PA.length-1);
document.addEventListener("click",ev=>{
  let el=ev.target&&ev.target.closest&&ev.target.closest("[data-i]");
  if(el&&typeof PA[+el.dataset.i]==="function"){ev.preventDefault();PA[+el.dataset.i]()}
});

function AB(a){
  let c=$("#ab");c.innerHTML="";
  let isChoice=typeof cur!=="undefined"&&!!cur;
  let hasLong=a.some(([t,f,d,opt])=>!(opt&&opt.sub)&&String(t||"").length>16);
  let hasMed=a.some(([t,f,d,opt])=>!(opt&&opt.sub)&&String(t||"").length>10);
  /* 仅事件抉择、单按钮或 ≤4 项长文案时走单列全宽；多按钮页保持双列/三列，避免「返回」被挤出屏外 */
  let useStack=isChoice||a.length===1||(hasLong&&a.length<=4);
  let useCols2=!useStack&&(a.length===2||(hasLong&&a.length>4)||(hasMed&&a.length<=6));
  c.className=useStack?"stack":useCols2?"cols2":"";
  c.style.gridTemplateColumns="";
  a.forEach(([t,f,d,opt])=>{
    let b=document.createElement("button");
    if(opt&&opt.sub){
      b.innerHTML=`<span class="btn-main">${t}</span><span class="btn-sub">${opt.sub}</span>`;
    }else{
      b.textContent=t;
    }
    b.onclick=f;
    if(useStack&&a.length>1){b.style.textAlign="left";b.style.padding="10px 12px";}
    if(opt&&opt.cls)b.className=opt.cls;
    else{
      /* 2.1：按文案自动分层——离开类弱化、情缘类玫瑰色、关键推进类强调 */
      let tx=String(t||"");
      if(/^(告辞|返回|离开|算了|改日再说|退走|合上|返回主页|返回首页|返回行动)$/.test(tx))b.className="btn-ghost";
      else if(/^【(情|近身|私会|同房|闲情|合欢|安慰|留宿)】|红袖同心|亲密情缘|❤|💗/.test(tx))b.className="btn-rose";
      else if(/^★/.test(tx))b.className="btn-primary";
    }
    if(d)b.disabled=true;
    c.append(b);
  });
}

/* 模块钩子安全调用（兼容 QuestModule 与 RomanceModule 链式挂载） */
const QH=(h,...a)=>{
  let r;
  for(const Q of [window.QuestModule]){
    if(r===true)break;
    try{if(Q&&typeof Q[h]=="function"){let x=Q[h](...a);if(r===undefined)r=x}}catch(e){console.error("module."+h,e)}
  }
  return r;
};

const FL=(...ks)=>{
  try{
    let o=window.FLAVOR;
    for(const k of ks){if(o==null)return null;o=o[k]}
    if(Array.isArray(o)&&o.length)return o;
    if(typeof o=="string")return[o];
    return null;
  }catch(e){return null}
};

function FXv(v,...k){
  try{
    let p=FL(...k);if(!p)return null;
    let t=pick(p);if(typeof t!="string")return null;
    v=v||{};
    return t.replace(/\{(name|enemy|realm|loc|npc|item)\}/g,(m,x)=>x=="name"?"你":x=="enemy"?(v.enemy||"对方"):x=="realm"?(v.realm||R[RT()]):x=="loc"?(v.loc||G.loc):x=="npc"?(v.npc||"故人"):(v.item||"遗物")).replace(/\{[^}]*\}/g,"");
  }catch(e){return null}
}

function cbt(k,e,c,p){
  if(!G||!ch(p))return;
  let t=FXv({enemy:e&&e.n},"combat",k);
  if(t)L(t,c==="g"?"mu":c==="r"?"r":"mu");
}

function ev(opts){
  opts=opts||{};
  /* 优先判定当前地点/大区可触发的奇遇人物开篇事件，避免被海量通用事件稀释 */
  if(!opts.secluded){
    let qIntros=E.filter(e=>e.isQuestIntro&&(e.l?e.l.includes(G.loc):e.z?e.z.includes(LC().z):1)&&(!e.if||e.if()));
    if(qIntros.length&&ch(.55)){cur=pick(qIntros);L(cur.t);return ui();}
  }
  let rare=ch((G.s.机缘+(conB("luck")?8:0))/150);
  let c=E.filter(e=>!!e.r==rare&&(e.l?e.l.includes(G.loc):e.z?e.z.includes(LC().z):1)&&(!e.if||e.if()));
  /* 闭关打断时过滤街头乞讨、商队、黑市摊主等明显户外市井事件 */
  if(opts.secluded){
    let outdoorRe=/街边|乞讨|商队|护镖|黑市|摊主|拍卖行|卜师|拦住去路/;
    let filtered=c.filter(e=>!outdoorRe.test(e.t||""));
    if(filtered.length)c=filtered;
    else c=E.filter(e=>!e.l&&!e.z&&!outdoorRe.test(e.t||"")&&(!e.if||e.if()));
  }
  if(!c.length)c=E.filter(e=>!e.r&&!e.l&&!e.z);
  cur=pick(c);L(cur.t);ui();
}

const NOPT={};
const qn=(r,id)=>r&&typeof r=="object"&&r.t!=null&&!("id" in r)?{t:r.t,id,hd:r.title,c:(r.c&&r.c.length?r.c:[[id?"返回":"继续",()=>id?undefined:0]]).map(x=>[x[0],()=>qn(x[1]?x[1]():undefined,id),x[2]])}:r;

/* 任务与情缘模块标准接口（完全保留原 QAPI 契约） */
const QAPI={
  raw:()=>({G,L_,NPC,FM,T,ART}),G:()=>G,qs:()=>G&&(G.qs=G.qs||{}),npc:id=>ns(id),favor:(id,n)=>af(id,n),
  lv:()=>G.lv,realm:()=>RT(),realmName:r=>R[r==null?RT():r],rn:()=>rn(),age:()=>Math.floor(18+G.m/12),year:()=>YR(),month:()=>G.m,loc:()=>G.loc,zone:()=>LC().z,
  gold:()=>G.g,stat:k=>G.s[k],rep:k=>G.rp[k],sect:()=>G.f.sect?G.sr:-1,hasItem:k=>G.inv[k]||0,knowsTech:n=>G.tc.includes(n),knowsFormation:id=>G.zf[id]!=null,formationLv:id=>ZL(id),
  rand:rnd,chance:ch,pick,log:(t,c)=>L(t,c||""),addGold:n=>{G.g=Math.max(0,G.g+n)},addExp:f=>gx(NEED()*f),addStat:(k,n)=>{G.s[k]=Math.max(0,G.s[k]+n)},addRep:(k,n)=>{G.rp[k]+=n},
  addContrib:n=>{G.sc+=n;G.st+=n},addLife:y=>{G.lb=(G.lb||0)+y},hurt:f=>hurt(f),heal:()=>{G.hp=HP();G.mp=MP()},passMonths:n=>{for(let i=0;i<n;i++)if(mon(.2))return true;return false},
  addItem:(k,n=1)=>add(k,n),takeItem:(k,n=1)=>{if((G.inv[k]||0)<n)return false;dec(k,n);return true},itemName:k=>nm(k),addGear:(t,q)=>gg(Math.min(8,t),q),
  defArtifact:o=>{if(ART.some(a=>a.n==o.n))return;ART.push(Object.assign({x:1},o))},giveArtifact:n=>{let i=AI(n);if(i<0||G.own.includes(i))return false;let g=mkA(i);g.id=G.gid=(G.gid||1)+1;G.gear.push(g);G.own.push(i);return true},
  defTech:(n,o)=>{let obj=Object.assign({x:1},o);if(!obj.cat)obj.cat=obj.passive?"心法":obj.h?"辅助":obj.b?"防御":obj.x?"身法":"攻击";if(!obj.elem)obj.elem="无";T[n]=obj},learnTech:n=>{if(!T[n]||G.tc.includes(n))return false;G.tc.push(n);L("习得术法《"+n+"》！","g");return true},learnFormation:id=>zLearn(id),formations:()=>Object.fromEntries(Object.entries(FM).map(([k,v])=>[k,{n:v.n,q:v.q,t:zNeed(k),base:v.t,lv:G.zf[k]!=null?ZL(k):-1,known:G.zf[k]!=null}])),addFormationExp:(id,n)=>zx(id&&FM[id]?id:null,n||1),formationSkill:()=>ZD(),
  setDao:n=>{n=n||1;let same=G.f.dao===n;G.f.dao=n;delete G.f.daoOff;if(!same&&!G.log.slice(-4).some(x=>x[0].includes("道侣")&&(n===1||x[0].includes(n)))){L("【道侣】你与"+(n===1?"道侣":n)+"结为道侣，此后同修，闭关修炼增速一成。","g");addBio("结为道侣",`与${n===1?"道侣":n}喜结连理。`)}},
  clearDao:why=>{if(!G.f.dao)return;G.f.dao=0;G.f.daoOff=1;L("【道侣】"+(why||"道侣缘尽")+"，同修之益不再。","r")},hideNPC:(id,on=1)=>{if(NPC[id])NPC[id].hid=on?1:0},hasDao:()=>G.f.dao||null,setAssist:(id,on)=>{G.as=G.as||{};if(on)G.as[id]=1;else delete G.as[id]},assists:()=>asList().map(x=>x.id),isDead:id=>NDEAD(id),markDead:id=>{let q=G.qs=G.qs||{};(q.dead=q.dead||{})[id]=1},lifespan:()=>LIFE[RT()]+(G.lb||0),
  moveTo:loc=>{if(L_[loc])G.loc=loc},
  fight:o=>{dg=null;cur=null;fight(o.n,o.l,"n",o.m||1,o.boss?1:0,0,"q:"+(o.key||""),{el:o.elite?(o.affix||elAf()):null,sp:o.spar})},
  dialog:n=>{dg=qn(n,null);ui()},say:(title,t,c)=>({title,t,c}),
  npcOptions:(id,f)=>{(NOPT[id]=NOPT[id]||[]).push(f)},addNPC:(id,o)=>{NPC[id]=o},addEvent:o=>E.push(o),addEncounter:f=>ENC.push(f),
  flavor:(...k)=>FL(...k),flavorLine:(v,...k)=>FXv(v||{},...k),npcs:()=>Object.fromEntries(Object.entries(NPC).map(([k,v])=>[k,{n:v.n,loc:v.loc,tt:v.tt}])),locations:()=>L_,ui:()=>ui()
};

window.JT.Core.Event={act,AB,QH,FL,FXv,cbt,ev,qn,QAPI,NOPT};
