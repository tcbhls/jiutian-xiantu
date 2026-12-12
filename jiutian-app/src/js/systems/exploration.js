/* ==== js/systems/exploration.js ==== */
/* 《九天仙途》世界探索、出行、采集、历练与跨境界遭遇系统 */
const ltype=l=>l.shop?"城":l.sect?"宗":l.demon?"魔":l.z==5?"海":l.z==6?"古":"野";

function scene(){
  let l=LC(),m=G.m%12,s=SEA[m],sd=G.m*7+G.loc.length*13;
  let w_=typeof curWeather==="function"?curWeather():"晴空万里";
  let ph_=typeof curPhase==="function"?curPhase():"白昼";
  let isNight=/夜/.test(ph_);
  /* 时辰与当前昼夜保持同步，避免白昼拼接夜色/晚风描写 */
  let tod=isNight?"夜":TOD[(G.m*5+G.loc.length)%2];
  let at=FL("scenes",G.loc,s)||FL("scenes",G.loc)||FL("scene",G.loc)||AMB[ltype(l)];
  let sa=FL("seasons",s)||SEAA[s];
  let tb=FL("scenesByTime",G.loc,tod)||FL("scenesByTime",tod)||FL("scenesByTime",ltype(l),tod);
  const filterByEnv=(arr)=>{
    if(!Array.isArray(arr)||!arr.length)return arr||[];
    let badDay=/晚风|暮色|月色|月光|夜景|深夜|子时|亮着一格窗|点灯|灯火|夜里/;
    let badNight=/日头|烈日|正午|午后|午间|晌午|清晨|早市|白天|天光刚|艳阳|晒得|大太阳|晨雾/;
    let badStorm=/日头毒|晴空|万里无云|艳阳|晒得|暖阳/;
    let badClear=/暴雨|雷鸣|雨声|大雪|积雪/;
    let f=arr.filter(str=>{
      if(!isNight&&badDay.test(str))return false;
      if(isNight&&badNight.test(str))return false;
      if((w_==="九霄雷暴"||w_==="灵雨绵绵"||w_==="凛冽寒雪")&&badStorm.test(str))return false;
      if(w_==="晴空万里"&&badClear.test(str))return false;
      return true;
    });
    return f.length?f:arr;
  };
  let pk=a=>{let arr=filterByEnv(a);return arr[sd%arr.length]||"";};
  let tbFiltered=filterByEnv(tb);
  let sv_=pk(sa);
  let lm=typeof curLocMod==="function"?curLocMod():null;
  let seaTip=s=="夏"?"·夏炎":s=="秋"?"·秋丰":s=="冬"?"·冬雪":"·春荣";
  /* 夜晚晴空改称「晴夜朗月」，雷雨雪天不再出现「月圆之夜」 */
  let wDisp=(isNight&&w_==="晴空万里")?"晴夜朗月":w_;
  let phDisp=ph_;
  if(ph_==="月圆之夜"&&(w_==="九霄雷暴"||w_==="灵雨绵绵"||w_==="凛冽寒雪")){
    phDisp=w_==="九霄雷暴"?"雷夜":w_==="灵雨绵绵"?"雨夜":"雪夜";
  }
  return{
    h:`${SEAN[m]}·${wDisp}·${phDisp}${lm?"·"+lm.n:""}`,
    t:(sv_.length>10?sv_+" ":"")+pk(at)+(tbFiltered.length?" "+tbFiltered[(sd>>2)%tbFiltered.length]:"")+(lm?`<br><small class="ac">【地域状态·${lm.n}】${lm.d}（余${lm.left}月）</small>`:"")+(w_=="九霄雷暴"?"<br><small class='g'>【天气·九霄雷暴】雷/金雷灵根修炼效率+25%！</small>":w_=="灵雨绵绵"?"<br><small class='g'>【天气·灵雨绵绵】木/水灵根修炼+15%，采药产量+1！</small>":seaTip&&s=="秋"?"<br><small class='g'>【时令·金秋矿显】秋季采矿产量额外+1！</small>":"")
  };
}

function chatter(){
  let r=RT(),p=null;
  for(let k=r;k>=0&&!p;k--)p=FL("chatter",G.loc,String(k));
  if(!p)for(let k=r;k<=8&&!p;k++)p=FL("chatter",G.loc,String(k));
  p=p||FL("chatter",G.loc)||FL("chatter","通用",String(r))||FL("chatter",String(r));
  return p?pick(p):null;
}

/* 飞剑御空信息：根据武器飞剑提供出行加速与空战机动加成 */
function swordFlightInfo(){
  let w=G&&G.eq&&G.eq.w;
  if(!w)return{canFly:false,speedBon:0,airDodge:0,airAtk:0,name:"未佩飞剑"};
  let t=w.t||0,q=w.q||0,e=w.e||0;
  let speedBon=t>=5||q>=3||e>=6?2:1;
  return{canFly:true,speedBon,airDodge:.06+q*.02,airAtk:.08+t*.02,name:w.n};
}

const travelMonths=(fromK,toK)=>{
  let a=Z[L_[fromK].z],b=Z[L_[toK].z],rawM=1+Math.abs(a[1]-b[1])+Math.abs(a[2]-b[2]),r=RT();
  let fl=swordFlightInfo();
  if(r>=6)return 0;
  let res=rawM-Math.floor(r/2)-fl.speedBon;
  return fl.canFly&&(fl.speedBon>=2||rawM<=2)?Math.max(0,res):Math.max(1,res);
};

function go(k){
  if(!L_[k])return;
  if(L_[k].immortal&&!G.ascended){
    L("仙凡有别，须先于昆仑天墟渡过九九飞升雷劫，方能踏足仙界！","r");ui();return;
  }
  if(L_[k].skyMap&&(!swordFlightInfo().canFly||RT()<1)){
    L("九天罡风层悬浮万丈高空，须达筑基期且装备飞剑御空方能登临！","r");ui();return;
  }
  if(!L_[k].immortal&&!L_[k].sect&&RT()<((L_[k].lv>>2)-2)){
    L(`【${k}】凶险非常，须达${R[Math.max(0,(L_[k].lv>>2)-2)]}方能前往！`,"r");ui();return;
  }
  if(L_[k].sect&&G.f.sect&&G.sectName!=k&&(G.lv>>2)<4){
    L(`山门大阵阻隔，非【${k}】弟子或化神以上大能不可擅入。`,"r");ui();return;
  }
  let fl=swordFlightInfo(),n=travelMonths(G.loc,k);G.loc=k;tab=0;
  for(let i=0;i<n;i++)if(mon(.1))return;
  let aw=n>=2&&ch(.35)?awayTxt("历练",n):"";
  let spd=n==0?(fl.canFly?"御剑破空，瞬息而至":"缩地成寸，瞬息而至"):"历时"+n+"月，"+(fl.canFly?"御剑疾行抵达":"御风抵达");
  L(spd+k+"。"+(aw||L_[k].d),"mu");
  QH("onArrive",k);
  if(window.JT_FEM_MIND)window.JT_FEM_MIND.tryProactiveNpcTalk("arrive");
  ui();
}

/* 飞剑御空高空云海巡游与空战 */
function flyExplore(){
  let fl=swordFlightInfo();
  if(!fl.canFly)return L("请先装备一柄飞剑，方能施展御剑凌空巡游！","r"),ui();
  let costMp=Math.max(10,Math.floor(MP()*.1));
  if(G.mp<costMp)return L("灵力不足以支撑长时间御剑凌空！","r"),ui();
  G.mp-=costMp;
  if(mon(.3))return;
  let t=Math.min(8,Math.max(1,tr0()));
  let rRoll=Math.random();
  if(rRoll<.36){
    let amt=2+rnd(2);
    add("o:"+t,amt);gx(NEED()*.06);
    L(`【御剑凌空】你脚踏「${fl.name}」扶摇九万里，于罡风云海采得 ${OR[t]}×${amt}，并悟剑气修为精进！`,"g");
    ui();
  }else if(rRoll<.62){
    let g=Math.floor((60+G.lv*25)*(1.3**tr0()));
    G.g+=g;if(typeof recordEcon==="function")recordEcon("in","云海巡游机缘",g);
    L(`【云海浮岛】御剑巡游发现一处漂浮古修亭台，拾得灵石 ${fm(g)} 与前人留下的剑意感悟！`,"g");
    G.s.悟性+=(ch(.25)?1:0);
    ui();
  }else{
    let airEnemy=pick(["罡风剑灵","云海雷鹰","九霄巡风妖将","域外御剑散修"]);
    L(`【高空空战】踏「${fl.name}」掠过云海，与「${airEnemy}」爆发空中激斗！（飞剑机动：闪避+${Math.round(fl.airDodge*100)}%·剑伤+${Math.round(fl.airAtk*100)}%）`,"g");
    fight(airEnemy,Math.max(2,LC().lv),"n",1.08,0,0,0,{skyBattle:1,el:ch(.25)?elAf():0});
  }
}

function gather(h){
  if(mon(.3))return;
  let t=tr0(),wb=typeof worldGatherBon==="function"?worldGatherBon(!!h):0;
  let ap=typeof activePetObj==="function"?activePetObj():null;
  let petBon=(ap&&(ap.life||0)>0)?(1+Math.floor((ap.stage||1)/2)):0;
  if(ch(.22)){let l=LC(),m=pick(l.mon.filter(x=>!x[2]));fight(m[0],m[1],"n",1,0,0,0,ch(.08)?{el:elAf()}:0)}
  else{
    let c=1+rnd(3)+(M().alc&&h?1:0)+wb+petBon;
    add((h?"h:":"o:")+t,c);
    L("你"+(h?"采得":"挖得")+(h?HB[t]:OR[t])+"×"+c+(wb?"（时令/天时增产+"+wb+"）":"")+(petBon?`（灵兽「${ap.n}」协助寻获+${petBon}）`:"")+"。","g");
    ui();
  }
}

const ENC=[];
function adv(){
  if(mon(.3))return;
  let l=LC();
  /* 优先触发任务/情缘专属历练奇遇（如青云宗顾青禾、祝绯烟、青棠、萧寒衣等），避免被闲聊或随机游历抢占回合 */
  if(QH("onAdv")===true)return;
  for(const f of ENC){try{if(f()===true)return}catch(e){console.error(e)}}
  if(window.JT_FEM_MIND&&window.JT_FEM_MIND.tryProactiveNpcTalk("adv"))return;
  if(Array.isArray(G.husbandNemesis)&&G.husbandNemesis.length&&ch(.2)){
    let idx=rnd(G.husbandNemesis.length),hnem=G.husbandNemesis[idx];
    let hTrait=hnem.hTrait||"暴烈";
    let moxing=["暴烈","占有","记仇","蛮横","兽性","多疑","阴毒","狂暴"];
    let cunning=moxing.indexOf(hTrait)>=0; // 性格狠辣的，不肯轻易放过
    let cart=(!cunning)&&hnem.lv<=G.lv; // 实力不如你且没到死仇程度的，才可能赔钱打发
    let greet = hTrait==="城府" ? `【${hnem.hName}】缓步拦路，拱手“笑道”：“阁下好雅兴，竟连本座的人也有胆染指。今日可否赏脸，论个清楚？”`
      : hTrait==="阴毒" ? `【${hnem.hName}】拦在路中央，眼神阴鸷：“好胆，本座与内子的事，也敢插手？”`
      : `【${hnem.hName}】双眼赤红拦路：“畜生！今日必为吾妻【${hnem.wifeName}】讨个公道！”`;
    let opts=[
      ["应战死斗",()=>{G.husbandNemesis.splice(idx,1);fight(hnem.hName+"（夫君复仇）",Math.max(G.lv,hnem.lv-1),"n",1.25,1,0,"husbandRevenge",{el:elAf()}) }]
    ];
    if(cart){
      opts.push(["重金赔罪（损失四成五灵石）",()=>{let cst=Math.floor(G.g*.45);G.g-=cst;G.husbandNemesis.splice(idx,1);L(`你肉痛地抛出 ${fm(cst)} 灵石，总算暂时压下了这桩仇怨。`,"r")}]);
    }else{
      opts.push(["（此人恨意滔天，赔罪无用）",()=>L("你欲以灵石息事，对方却不为所动：“今日，必须留下一人！”","r")]);
    }
    cur={t:greet,c:opts};
    L(`【血海深仇】${hnem.hName}为妻报仇，寻上门来！`,"r");return ui();
  }
  if(Array.isArray(G.nemesis)&&G.nemesis.length&&ch(.18)){
    let idx=rnd(G.nemesis.length),nem=G.nemesis[idx];
    cur={t:`【仇敌寻仇】昔日被你放走的手下败将<b>【${nem.n}】</b>带着帮手拦住了去路：“今日定要报当日之辱！”`,c:[
      ["斩草除根",()=>{G.nemesis.splice(idx,1);fight(nem.n+"（复仇）",Math.max(G.lv,nem.lv+2),"n",1.15,1,0,"nemesis",{el:elAf()}) }],
      ["破财消灾（损失三成灵石）",()=>{G.g=Math.floor(G.g*.7);L(`你交出三成灵石打发走了${nem.n}。`,"r")}]
    ]};
    L(`【仇敌】${nem.n}寻上门来报仇！`,"r");return ui();
  }
  let roamIds=Object.keys(FEM_LOOKS).filter(id=>!NDEAD(id)&&!(NPC[id]&&NPC[id].hid)&&G.loc!=npcLoc(id));
  if(roamIds.length&&ch(.14)){
    let rid=pick(roamIds),rName=(NPC[rid]&&NPC[rid].n)||(EXTRA_FEMALES[rid]&&EXTRA_FEMALES[rid].n)||"神秘女修";
    let favV=fv(rid);
    cur={t:`【红颜游历】你在${G.loc}漫步历练时，意外撞见了在此游历的<b>【${rName}】</b>！<br><small>${FEM_LOOKS[rid]}</small>`,c:[
      ["上前亲昵叙话",()=>{let addS=af(rid,6+Math.floor((G.s.魅力||6)/3));L(`【偶遇】你在${G.loc}偶遇游历中的${rName}，两人相谈甚欢${addS}。`,"g")}],
      ...(favV>=70?[["邀她就近寻一处静谧洞府温存",()=>{let sc=INTIMATE_SCENES[rid];let eroTxt=null;try{eroTxt=W.ERO_SCENES&&ERO_SCENES.get(rid,"bed")}catch(e){eroTxt=null}if(!eroTxt&&(!sc||!sc.bed))return L(`你与${rName}相视一笑，各自继续赶路。`);let addS=af(rid,10);G.hp=HP();G.mp=MP();L(`【偶遇温存】你与游历中的${rName}在野外洞府小叙温存，气血灵力全满${addS}！`,"g");dg=nd(`${eroTxt||pick(sc.bed)}<br><br><small class="g">${addS}</small>`,NPC[rid]?rid:null)}]]:[]),
      ["微笑致意，各自赶路",()=>L(`你与${rName}点头致意，各自继续游历。`)]
    ]};
    L(`【红颜游历】你在${G.loc}偶遇了正在外游历的【${rName}】！`,"g");return ui();
  }
  if(G.rumor){G.rumor=0;return puzzle()}
  if(G.bty&&G.loc==G.bty.loc&&ch(.4)){fight(G.bty.n,G.bty.l,"n",1,1,1);return}
  if(G.sq&&G.loc==G.sq.loc&&ch(.45)){fight(G.sq.n,G.sq.l,"n",1,1,0,"sq");return}
  G.xr=(G.xr||0)+1;
  if(!l.sect&&ch(Math.min(.12,.012+G.xr*.004))){G.xr=0;return xEnc()}
  let nb=l.mon.filter(x=>!x[2]),bs=l.mon.filter(x=>x[2]),m=bs.length&&ch(.08)?pick(bs):pick(nb);
  let ph=typeof curPhase==="function"?curPhase():"白昼",lm=typeof curLocMod==="function"?curLocMod():null;
  if(ph==="月圆之夜"&&ch(.26)){
    let tMoon=tr0();
    L("【月圆奇变】皓月当空，太阴月华倾泻如水，一头稀世「太阴月华兽」踏月而来！","g");
    return fight("太阴月华兽",Math.max(2,LC().lv+1),"n",1.12,1,0,0,{el:["迅捷"]});
  }
  if(ph==="深夜"&&ch(.2)){
    cur={t:`【深夜奇遇】夜深人静之际，一位身披玄色斗篷的夜行前辈于${G.loc}巷角驻足：“小友这么晚还在苦修？此乃夜游余物，权作有缘。”`,c:[
      ["抱拳领受深夜秘赠",()=>{let t=tr0(),rw=gg(t,2);add("d:培元:"+t,1);L(`前辈抛来【${rw}】与一瓶培元丹后悄然没入夜色！`,"g")}],
      ["向其请教夜观天象之法",()=>{G.s.悟性++;G.sn+=15;L("夜行前辈点拨数语，你悟性+1、神识大涨！","g")}]
    ]};
    L("你在深夜偶遇了神秘的夜行前辈！","g");return ui();
  }
  if(lm&&lm.ruinLoot&&ch(.22)){
    let t=tr0(),rw=gg(t,ch(.3)?2:1);
    L(`【战火遗宝】你在「${lm.n}」的残垣间摸索出一件旧修遗落的【${rw}】！`,"g");return ui();
  }
  if(lm&&lm.n==="丹瘟弥漫"&&hk()&&ch(.25)){
    let k=hk();dec(k);let rwG=180+G.lv*35;G.g+=rwG;G.rp.正道+=8;
    if(typeof recordEcon==="function")recordEcon("in","行医赈瘟谢礼",rwG);
    L(`【赈瘟积德】你取出${nm(k)}救治染疾百姓，获城主府酬谢灵石 ${fm(rwG)}、正道声望+8！`,"g");return ui();
  }
  if(ch(.6)){let el=!m[2]&&ch(.12+RT()*.01);fight(m[0].replace("★",""),m[1],"n",1,m[2],0,0,el?{el:elAf()}:0)}
  else ev();
}

function xEnc(){
  let r=RT(),up=r<8&&ch(.8),d=up?1+(ch(.25)&&r<7?1:0):0,xl=Math.min(35,G.lv+(up?4*d:-6)),rn_=R[Math.min(8,xl>>2)],op=FL("crossRealm","openers")||FL("cross")||XO;
  let k=up?pick(["凶","凶","善","遗"]):pick(["援","弱"]);G.xs=(G.xs||0)+1;
  if(k=="凶"){
    let n=pick([rn_+"期魔修","游荡的"+rn_+"妖王","嗜杀的"+rn_+"散修","过境的上古凶兽"]),mz=G.zc&&G.zc.id=="mz"&&G.zc.n>0;
    cur={t:"【越阶遭遇】"+pick(op)+"<br>来者是一名<b>"+n+"</b>，修为远在你之上，正冷冷打量着你。"+((x=>x?"<br><small>"+x+"</small>":"")(FXv({enemy:n,realm:rn_},"crossRealm","danger"))),c:[
      ["硬拼（胜则大获，败则凶险）",()=>fight(n,xl,"n",1,1,0,"xr",{xr:1})],
      [mz?"催动迷踪阵脱身（必成）":"全力遁逃（看神识）",()=>{if(mz){G.zc.n--;zx("mz",2);if(G.zc.n<=0)G.zc=null;L("白雾起处，你已远在百里之外。","g");return}if(ch(.3+SL(G.sn)*.03+(G.r=="雷灵根"?.1:0))){G.m+=1;L("你燃尽灵力，侥幸遁出百里。","g")}else{L("你没能逃掉！","r");fight(n,xl,"n",1,1,0,"xr",{xr:1})}}],
      ["献宝求饶",()=>{let v=Math.floor(G.g*.3);G.g-=v;G.s.道心=Math.max(0,G.s.道心-1);L("你献上"+fm(v)+"灵石，对方嗤笑一声，扬长而去。道心-1。","r")}]].concat(G.rp.正道>=40||G.rp.魔道>=40?[["报出名号交涉",()=>{if(ch(.6)){L("对方听过你的名号，沉吟片刻，竟拱手离去。","g");G.s.道心++}else{L("“名号？在我面前不值一提。”","r");fight(n,xl,"n",1,1,0,"xr",{xr:1})}}]]:[])};
    L(cur.t.replace(/<[^>]+>/g,""),"r");return ui();
  }
  if(k=="善"){
    let fo=FXv({enemy:"那位前辈",realm:rn_},"crossRealm","fortune");
    cur={t:(fo?"<small>"+fo+"</small><br>":"")+"【越阶机缘】一位"+rn_+"境的前辈驻足于你面前，目光温和：“小友根骨尚可，可愿听老夫一言？”",c:[
      ["恭敬请教",()=>{let x=pick([0,1,2]);if(x==0){gx(NEED()*.6);L("前辈一指点在你眉心，你修为大进！","g")}else if(x==1){G.s.悟性+=2;L("前辈讲道三日，你悟性+2。","g")}else{let u=Object.keys(FM).filter(k=>G.zf[k]==null);if(u.length){zLearn(pick(u))}else{G.zd+=30;L("前辈与你推演阵图，阵道经验+30。","g")}}}],
      ["求赐法宝",()=>{if(ch(.5+(G.s.机缘+(conB("luck")?8:0))/80)){L("前辈哈哈一笑，抛来一件"+gg(Math.min(8,r+1),2)+"。","g")}else{G.s.道心--;L("前辈摇头：“贪心了。”转身消失。道心-1。","r")}}]
    ]};
    L("你遇见一位"+rn_+"境前辈。","g");return ui();
  }
  if(k=="遗"){
    cur={t:"【坐化遗泽】山洞深处，一位"+rn_+"境修士倚壁而坐，气息奄奄：“道友……我大限已至，可愿替我了却一桩心愿？”",c:[
      ["答应他，为他送终",()=>{let t=Math.min(8,r+1);G.s.道心++;add("h:"+t,2);L("你为他守了最后一夜。他留下遗物："+gg(t,ch(.3)?3:2)+"、"+HB[t]+"×2，并传你"+lt()+"。道心+1。","g")}],
      ["喂他回春丹续命",()=>{let k=hk();if(!k)return L("你身上没有回春丹。","r");dec(k);G.s.机缘+=2;G.rp.正道+=5;L("他缓过一口气，郑重道谢，留下一枚玉符后离去。机缘+2，正道声望+5。","g")}],
      ["趁他虚弱夺宝",()=>{G.rp.魔道+=8;G.s.道心-=2;if(ch(.5)){L("你夺走他的储物袋，得"+gg(Math.min(8,r+1),2)+"。道心-2。","r")}else{L("他回光返照，一掌拍来！","r");fight("回光返照的"+rn_+"修士",xl,"n",.8,1,0,"xr",{xr:1})}}]
    ]};
    L("你在山洞中发现一位垂死的前辈。","mu");return ui();
  }
  if(k=="援"){
    let t=tr0();
    cur={t:"【遭遇】几名修为尚浅的低阶修士被妖兽围困，向你高声呼救。",c:[
      ["出手相救",()=>{G.rp.正道+=4;G.s.道心++;add("d:回春:"+t,1);L("你挥手间驱散妖兽。几人千恩万谢，凑出一枚回春丹相赠。道心+1。","g")}],
      ["视而不见",()=>{G.s.道心--;L("你转身离开，身后的呼救声渐渐微弱。道心-1。","r")}]
    ]};
    return ui();
  }
  cur={t:"【遭遇】一个低阶劫修不知天高地厚，拦路要你交出储物袋。",c:[
    ["教训他",()=>{G.g+=30+G.lv*10;L("你随手一挥，他便倒飞出去，留下了一袋灵石。","g")}],
    ["放他走",()=>{G.s.道心++;L("你摆摆手，他连滚带爬地跑了。","g")}]
  ]};
  ui();
}

function puzzle(){
  let ans=[0,1,2].map(()=>rnd(8)),st=0,l=LC(),t=Math.min(8,tr0()+1),zd=ZD();
  const step=()=>{
    let opts=[ans[st]];while(opts.length<3){let x=rnd(8);if(!opts.includes(x))opts.push(x)}opts.sort(()=>Math.random()-.5);
    let hint=zd>=2+st*2?"（阵道Lv"+zd+"：你看出生门在「"+BG[ans[st]]+"」位）":"（阵道不足，只能凭感觉）";
    return{t:"【秘境·阵门】光门之后是一座残阵，第"+(st+1)+"/3重阵纹流转。"+hint+"<br>你踏向哪一方位？",id:null,c:opts.map(o=>["踏入「"+BG[o]+"」位",()=>{
      if(o==ans[st]){st++;zx(Object.keys(G.zf)[0]||"jl",1);G.zd+=2;if(st<3)return step();add("h:"+t,3);add("o:"+t,3);add("c:"+t,2);let a=ch(.35)?ga(t):null;L("【秘境】三重阵门尽破，你步入秘境核心：得灵材无数、"+gg(t,ch(.4)?3:2)+(a?"，以及名宝【"+a+"】":"")+"！","g");return 0}
      L("阵纹骤亮，守阵傀儡苏醒！","r");fight("秘境守阵傀儡",l.lv+3,"n",1.1,1);return 0
    }]).concat([["退出秘境",()=>0]])};
  };
  dg=step();L("你循着线索找到一处隐秘的秘境入口，门上阵纹流转。","mu");ui();
}

window.JT.Systems.Exploration={scene,chatter,swordFlightInfo,travelMonths,go,flyExplore,gather,adv,xEnc,puzzle,ENC};
