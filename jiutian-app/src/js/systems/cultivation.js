/* ==== js/systems/cultivation.js ==== */
/* 《九天仙途》修炼与突破系统（闭关、闭关至瓶颈、突破/渡劫、演武训练） */
function teach(){
  let m=M();
  (m.t||[]).forEach(([t,n])=>{
    if(!G.tc.includes(t)&&G.af>=n){
      G.tc.push(t);
      L("师父传你术法《"+t+"》！","g");
      addBio("师门授艺",`得${m.n}传授《${t}》。`);
    }
  });
}

/* 估算当前每闭关一月的期望修为增速与拆解项（与 mon() 公式保持一致） */
function calcMonthlyExp() {
  if (!G) return { perMonth: 1, detail: "", estNeed: 1 };
  let rootMul = ROOTS[G.r] || 1;
  let wxMul = 1 + (G.s.悟性 || 5) / 60;
  let locMul = (LC() && LC().m) || 1;
  let masterMul = (typeof M === "function" && M().c) || 1;
  let trMul = 1 + (typeof TR === "function" ? TR("cult") : 0);
  let daoMul = G.f && G.f.dao ? 1.1 : 1;
  let zMul = typeof zCult === "function" ? zCult() : 1;
  let pathMul = (typeof pathB === "function" && pathB("cult")) || 1;
  let wMul = typeof worldCultMul === "function" ? worldCultMul() : 1;
  let perMonth = Math.max(0.5, NEED() / (30 + G.lv * 14) * rootMul * wxMul * locMul * masterMul * trMul * daoMul * zMul * pathMul * wMul);
  let parts = [`灵根×${rootMul}`, `悟性×${wxMul.toFixed(2)}`];
  if (locMul !== 1) parts.push(`灵脉×${locMul.toFixed(2)}`);
  if (zMul > 1.01) parts.push(`阵/洞府×${zMul.toFixed(2)}`);
  if (wMul !== 1) parts.push(`天时×${wMul.toFixed(2)}`);
  if (daoMul > 1) parts.push("道侣×1.1");
  let rem = Math.max(0, NEED() - G.x);
  let estNext = rem > 0 ? Math.max(1, Math.ceil(rem / perMonth)) : 0;
  return { perMonth, detail: parts.join(" · "), estNext };
}

function cult(n){
  let m0=G.m,lv0=G.lv,r0=rn(),intr=0,midEv="";
  let hp0=HP(),mp0=MP(),at0=AT(),df0=DF();
  for(let i=0;i<n;i++){
    if(mon(1))return;
    if(i>0&&i<n-1&&!midEv&&ch(.06)){
      if(ch(.55)){let bon=Math.floor(NEED()*.2);gx(bon);midEv=`闭关期间心如古井，忽有所悟，额外获修为 ${fm(bon)} 点！`}
      else{G.s.道心++;midEv="闭关冥想破除心障，道心+1！"}
      L("【闭关奇机】"+midEv,"g");
    }
    if(i<n-1&&ch(.03)){intr=1;break}
  }
  let dm=G.m-m0,dlv=G.lv-lv0;
  let statDiff=dlv>0?`<br><small class="g">属性成长：血 ${fm(hp0)}→${fm(HP())}(+${fm(HP()-hp0)}) · 灵 ${fm(mp0)}→${fm(MP())}(+${fm(MP()-mp0)}) · 攻 ${fm(at0)}→${fm(AT())}(+${fm(AT()-at0)}) · 防 ${fm(df0)}→${fm(DF())}(+${fm(DF()-df0)})</small>`:"";
  if(n>=6){
    let kind=dlv>0||G.lv%4<3?"闭关":"无事",fl=awayTxt(kind,dm),dur=dm>=12&&dm%12==0?(dm/12)+"年":dm+"月";
    let gain=dlv>0?`境界连破（${r0} → ${rn()}）`:G.lv%4==3&&G.x>=NEED()?"修为已达圆满瓶颈，亟待突破":`修为增至 ${Math.floor(G.x/NEED()*100)}%`;
    let npcNews=[];
    if(G.npcSim){
      Object.keys(G.npcSim).forEach((nid)=>{
        let ns_=G.npcSim[nid];
        if(ns_&&ns_.hist&&ns_.hist.length&&(fv(nid)>=10||ns_.st==="已故")&&npcNews.length<3){
          let last=ns_.hist[ns_.hist.length-1];
          if(last&&last.t&&!last.t.includes("静修求道"))npcNews.push(`${NPC[nid]?NPC[nid].n:nid}：${last.t}`);
        }
      });
    }
    let newsHtml=npcNews.length?`<br><small class="ac"><b>故人近况：</b><br>• ${npcNews.join("<br>• ")}</small>`:"";
    G.awayCard={title:intr?"闭关提前惊醒":"出关汇总",sub:`历时 ${dur} · ${gain}`,body:(midEv?midEv+"<br>":"")+(fl||"潜修打磨真元，根基愈发稳固。")+statDiff+newsHtml};
    L(`【出关汇总】闭关${dur}，${gain}。${fl?" "+fl:""}`,"g");
  }else if(!intr){
    L(dlv>0?`闭关${n}月，顺势突破至${rn()}（攻${fm(at0)}→${fm(AT())}，血${fm(hp0)}→${fm(HP())}）！`:"闭关"+(n<12?n+"月":n/12+"年")+"，修为精进。",dlv>0?"g":"");
  }
  if(intr){ev({secluded:true});return}
  ui();
}

function cultBottleneck(){
  if(G.lv%4==3&&G.x>=NEED())return L("你当前修为已达圆满瓶颈，请直接冲击瓶颈！","g"),ui();
  let m0=G.m,lv0=G.lv,r0=rn(),intr=0,maxSteps=600,steps=0,midEv="";
  let hp0=HP(),mp0=MP(),at0=AT(),df0=DF();
  while(steps<maxSteps){
    if(G.lv%4==3&&G.x>=NEED())break;
    if(mon(1))return;
    steps++;
    if(steps>2&&!midEv&&ch(.08)){
      G.s.道心++;
      midEv="闭关深处灵台澄明，道心+1！";
      L("【闭关奇机】"+midEv,"g");
    }
    if(steps>3&&ch(.015)){intr=1;break}
  }
  let dm=G.m-m0,dlv=G.lv-lv0,dur=dm>=12&&dm%12==0?(dm/12)+"年":dm+"月";
  let gain=dlv>0?`境界跃升（${r0} → ${rn()}）`:`修为推进至 ${Math.floor(G.x/NEED()*100)}%`;
  let statDiff=dlv>0?`<br><small class="g">属性成长：血 ${fm(hp0)}→${fm(HP())}(+${fm(HP()-hp0)}) · 灵 ${fm(mp0)}→${fm(MP())}(+${fm(MP()-mp0)}) · 攻 ${fm(at0)}→${fm(AT())}(+${fm(AT()-at0)}) · 防 ${fm(df0)}→${fm(DF())}(+${fm(DF()-df0)})</small>`:"";
  G.awayCard={title:intr?"闭关途中惊醒":"闭关直抵瓶颈",sub:`历时 ${dur} · ${gain}`,body:(midEv?midEv+"<br>":"")+(G.lv%4==3&&G.x>=NEED()?"丹田真元充盈澎湃，已触及突破瓶颈！":"")+statDiff};
  L(`【深度闭关】历时${dur}，${gain}。`,"g");
  if(intr){ev({secluded:true});return}
  ui();
}

/* 计算当前突破成功率（含破境丹、聚灵阵、混沌道体、轮回天赋与阵道加持） */
function calcBtProb(){
  if(!G)return 0;
  let r=RT(),ir=Math.min(8,r),pk=Object.keys(G.inv).filter(k=>k.startsWith("d:破境")&&+k.split(":")[2]>=ir).sort()[0];
  let jl=typeof jlHere==="function"?jlHere():0;
  let zBon=typeof zBt==="function"?zBt(ir):0;
  let p=.62+G.s.悟性/260+G.s.道心/360-Math.min(8,r)*.032+(pk?.22:0)+(conB("dao")?.08:0)+(conB("chaos")?.1:0)+reincB("bt")+zBon+(jl?.12+.015*ZL("jl"):0);
  return Math.max(.08,Math.min(.92,p));
}

function bt(){
  if(G.lv===35&&!G.ascended){
    if(!LC().sky){L("大乘圆满后须前往【"+SKY()+"】踏上飞升台，方能引动九九飞升雷劫！","r");return ui()}
    let r_=RT(),pk_=Object.keys(G.inv).filter(k=>k.startsWith("d:破境")&&+k.split(":")[2]>=Math.min(8,r_)).sort()[0];
    if(pk_){dec(pk_);L("服下"+nm(pk_)+"护持神魂。","g")}
    zBt(r_);
    fight("九九飞升雷劫",35,"a",1.5,1,0,"ascend",{pk:!!pk_});
    return;
  }
  if(G.ascended&&G.lv>=47){
    return die("你于九重仙界混沌仙台证得混元金仙永恒大道，功德圆满，泽被万世！",1);
  }
  let r=RT(),ir=Math.min(8,r),pk=Object.keys(G.inv).filter(k=>k.startsWith("d:破境")&&+k.split(":")[2]>=ir).sort()[0];
  let jl=jlHere(),p=calcBtProb();
  if(pk){dec(pk);L("服下"+nm(pk)+(r>=6?"，丹力护住心脉（本次天劫伤害-25%、劫力-15%）。":"。"))}
  if(jl)L("聚灵阵灵气汇于你周身，助你冲关。","g");
  if(r>=6){let tj=pick(["雷","火","心魔"]);fight("九重"+tj+"劫",G.lv,"t",.9+Math.min(10,r)*.1,0,0,0,{tj,pk:!!pk});return}
  if(ch(p)){
    G.lv++;G.x=0;G.hp=HP();G.mp=MP();
    L("【突破】灵气倒灌，天地异象！你突破至"+rn()+"！","g");
    addBio("境界突破",`破关成功，晋入${rn()}。`);
    QH("onBreak",G.lv);checkPathUnlocks();
  }else{
    G.x=Math.floor(G.x*.6);hurt(.3);G.s.道心=Math.max(0,G.s.道心-1);
    let t=FXv({},"breakthrough","失败");if(t)L(t,"mu");
    L(`突破失败（本次成功率${Math.round(p*100)}%），经脉受创、修为折损四成、道心-1。`,"r");
  }
  ui();
}

function train(k){
  let m=LC().arena?1.5:1,x=Math.floor((6+rnd(6))*m*(G.r=="土灵根"&&k=="tb"?1.2:1));
  if(k=="tb"){let c=Math.floor(24*(1+SL(G.tb)));if(G.g<c)return L("药浴需灵石"+c+"。","r"),ui();G.g-=c;G.tb+=x;L("药浴淬体，体魄修为+"+x+"（体魄Lv"+SL(G.tb)+"）。","g")}
  else if(k=="sn"){G.sn+=x;L("存想观神，神识修为+"+x+"（神识Lv"+SL(G.sn)+"）。","g")}
  else if(k=="wx"){let c=Math.floor(30*(1+G.lv/2));if(G.g<c)return L("购置道经需灵石"+c+"。","r"),ui();G.g-=c;if(ch(Math.max(.03,.22-G.s.悟性*.005))){G.s.悟性++;L("参悟道经，豁然开朗，悟性+1！","g")}else L("参悟道经，有所得，但未破关。")}
  else{if(ch(Math.max(.05,.4-G.s.道心*.008))){G.s.道心++;L("静坐养心，道心+1。","g")}else L("你静坐数月，心如止水。")}
  if(mon(.2)||mon(.2))return;
  ui();
}

function prac(t){
  G.tm[t]=(G.tm[t]||0)+3*(LC().arena?1.5:1);
  if(mon(.15))return;
  L("演练"+t+"，熟练度提升（Lv"+ML(t)+"）。","g");ui();
}

window.JT.Systems.Cultivation={teach,cult,cultBottleneck,bt,train,prac};
