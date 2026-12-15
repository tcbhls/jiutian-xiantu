import { ZIWEI_LINES } from "./ziwei-lines.js";
import { BRANCH, makeChart, rollBirth } from "./ziwei-engine.js";
import { TOKENS, DESTINY_QUESTS, questOf } from "./ziwei-data.js";
import { fate } from "./ziwei-bonus.js";
import { ZIWEI_STYLE } from "./ziwei-style.js";

// 星盘格位按传统上南下北，巳午未申居首行；同宫亮两印，借星不重复点亮四化。
const SQUARE=[14,13,12,8,4,0,1,2,3,7,11,15];
const SCHOOLS={sword:"剑修",saber:"刀修",rod:"棍修",gourd:"剑葫",mage:"法修",body:"体修"};
const PORTENTS={
  emperor:["紫府帝星","竹板一裂，潜龙始闻雷。","去青云镇西街找吴瞎子，问问断板里藏着的两枚残印。"],
  wolf:["杀破狼煞","一刃开长夜，孤星照大荒。","有人在镇外南坡打听你的刀法。赴约，去会一会三路宿敌。"],
  star:["机月天机","残卷无一字，借得满天星。","去天机城找阿萤和沈砚秋，循着星图破解三处奇阵。"],
  peach:["红鸾贪狼","红丝一缕系，灯下故人来。","在青云镇的花灯下求一支签，再到蓬莱月下照见旧缘。"]
};
const JU={
  2:"灵力上限 +12%，冰水功法与身法冷却缩短 6%。",
  3:"气血恢复与灵田产量 +20%，医木功法回血 +15%。",
  4:"基础攻击 +8%，暴击率 +4%，锻造时多得经验。",
  5:"气血上限 +14%，减伤 +4%，霸体更难被打断。",
  6:"暴击伤害 +16%，火雷功法威力 +10%。"
};
const TYPES=["禄","权","科","忌"];
const HOURS=Array.from(BRANCH,(b,i)=>b+"时 "+String((2*i+23)%24).padStart(2,"0")+"–"+String(2*i+1).padStart(2,"0"));
const NUM="一二三四五六七八九十";
const moon=n=>n===1?"正":n===12?"腊":n===11?"十一":NUM[n-1];
const dayName=n=>n===20?"二十":n===30?"三十":"初十廿"[Math.floor((n-1)/10)]+NUM[(n-1)%10];
const row=(name,value)=>'<div class="zw-row"><b>'+name+'</b><span>'+value+'</span></div>';
const opt=(n,caption)=>'<option value="'+n+'">'+caption+'</option>';
const opts=(start,count,label)=>Array.from({length:count},(_,i)=>opt(i+start,label(i+start))).join("");
const seal=t=>'<i class="zw-h'+TYPES.indexOf(t)+'">'+t+'</i>';
const starNames=p=>p.stars.length?p.stars.join(" · "):"借 "+p.borrowedStars.join(" · ");

function report(z,rebel,quests) {
  const [line,verse,preview]=PORTENTS[z.destinyLine];
  const token=TOKENS[z.destinyLine], id=questOf(z.destinyLine), task=DESTINY_QUESTS[id];
  const status=quests?.[id], clue=status==="done"?"此缘已结，信物留作纪念。":task.steps[status]?.d || preview;
  const {sihua:h,schoolFit:fit}=z;
  const school=key=>Object.keys(fit).filter(id=>fit[id]===key).map(id=>SCHOOLS[id]).join("、");
  const bonus=fate({ziwei:z});
  const poems=z.patterns.map(k=>ZIWEI_LINES.patterns?.[k]).filter(p=>p?.verse)
    .map(p=>"<b>"+p.epithet+"</b>　"+p.verse);
  const effect=(key,active,description)=>active?row(seal(key)+h[key].palace,description):"";
  return '<div class="zw-fate"><strong>'+line+'</strong><span>'+z.wuxingJuName+'</span><em>'+token+'</em></div>'+
    '<h3>'+(z.patterns.join(" · ") || z.mingStars.join("、")+"守命")+'</h3><blockquote>'+(poems.join("<br>")||verse)+'</blockquote>'+
    '<p>'+JU[z.wuxingJu]+'</p>'+
    '<div class="zw-fit">'+Object.entries(SCHOOLS).map(([id,name])=>{
      const rating={"天命极契":3,"契合":2,"常态":1}[fit[id]];
      return '<span class="zw-fit'+rating+'" title="'+fit[id]+'">'+name+' <b>'+"✦".repeat(rating)+"·".repeat(3-rating)+'</b></span>';
    }).join("")+'</div>'+
    '<p><b>'+school("天命极契")+'</b> 天命极契，普攻与本系功法伤害 +12%，真解更易参悟。<br>'+
    '<b>'+school("契合")+'</b> 契合，伤害 +6%，耗灵 −8%。其余流派修行如常。</p>'+
    (rebel?row("逆天改命","全流派伤害 +5%，暴击率 +3%。"):"")+
    '<h4>宿命支线</h4><b>'+task.n+'</b><p>'+clue+'</p>'+
    '<h4>星曜与命数</h4>'+
    effect("禄",bonus.lu,"斩敌与悬赏灵石 +18%，更容易捡漏。")+
    effect("权",bonus.quan,"重击破招与首领压制伤害 +10%。")+
    effect("科",bonus.ke,"打坐与功法参悟效率 +15%。")+
    row(seal("忌")+h["忌"].palace,"承伤 +5%。气血低于 35% 时破釜煞燃，攻速与攻击 +18%。")+
    (bonus.love?row("夫妻宫","红颜好感与情意 +20%，更易相遇。"):"")+
    (bonus.travel?row("迁移宫","移速 +5%，野外奇遇 +25%，身法冷却缩短 5%。"):"")+
    '<h4>生年四化</h4>'+TYPES.map(t=>row(seal(t)+h[t].star,"化"+t+"入"+h[t].palace)).join("");
}

function chartCells(z) {
  return z.palaces.map((p,i)=>{
    const k=SQUARE[p.branch], borrowed=!p.stars.length;
    const cls="zw-house"+(p.isMing?" zw-ming":"")+(p.isShen?" zw-shen":"");
    return '<button type="button" data-palace="'+i+'" class="'+cls+'" '+
      'style="grid-area:'+ (1+Math.floor(k/4))+" / "+(1+k%4)+'" aria-label="'+p.name+' '+p.ganzhi+' '+starNames(p)+'">'+
      '<span class="zw-pn"><b>'+(p.isMing?"命宫":p.name.slice(0,-1))+'</b>'+(p.isShen?'<em>身</em>':"")+'<small>'+p.ganzhi+'</small></span>'+
      '<span class="zw-stars'+(borrowed?" zw-borrow":"")+'">'+(borrowed?"借 ":"")+
        (borrowed?p.borrowedStars:p.stars).join(" ")+'</span>'+
      '<span class="zw-foot">'+p.sihua.map(h=>seal(h.type)).join("")+
        '<small>'+p.auxStars.join(" ")+'</small></span></button>';
  }).join("")+'<div class="zw-center" aria-live="polite"></div>';
}

function center(root,z,index) {
  const oppIdx=(index+6)%12;
  for(const cell of root.querySelectorAll("[data-palace]")) {
    const idx=Number(cell.dataset.palace);
    cell.setAttribute("aria-pressed",String(idx===index));
    cell.classList.toggle("zw-opp",idx===oppIdx);
  }
  const p=z.palaces[index], opp=z.palaces[oppIdx];
  root.querySelector(".zw-center").innerHTML='<div class="zw-wheel"></div><div class="zw-reading">'+
    '<b>'+p.ganzhi+' · '+p.name+(p.isShen?" · 身宫":"")+'</b><strong>'+starNames(p)+'</strong>'+
    '<span>'+(p.auxStars.join(" · ")||"无辅煞入宫")+'</span>'+
    (p.sihua.length?'<span>'+p.sihua.map(h=>h.star+seal(h.type)).join(" ")+'</span>':"")+
    '<small>对宫　'+opp.name+' · '+opp.ganzhi+'</small></div>';
}

function shell(view,editableName) {
  return '<style>'+ZIWEI_STYLE+'</style><div class="zw-frame">'+
    '<header><h2 id="zw-heading">'+(view?"观本命紫微盘":"天机问命 · 紫微起盘")+'</h2><span class="zw-date"></span></header>'+
    '<div class="zw-content"><section class="zw-scroll" tabindex="0">'+
    (view?'<div class="zw-owner"></div>':
      '<div class="zw-line"><label for="zw-name">道号</label><input id="zw-name" name="name" maxlength="12" autocomplete="off" placeholder="无名子"'+
      (editableName?"":" readonly")+'><select aria-label="性别" name="gender"><option value="male">男</option><option value="female">女</option></select></div>'+
      '<div class="zw-ways"><button data-zw="custom">自选生辰</button><button data-zw="roll">摇天机签</button></div>'+
      '<div class="zw-fields"><select name="year" aria-label="公历年">'+opts(1940,101,i=>i+" 年")+'</select>'+
      '<select name="month" aria-label="公历月">'+opts(1,12,i=>i+" 月")+'</select><select name="day" aria-label="公历日"></select>'+
      '<select name="hour" aria-label="时辰">'+opts(0,12,i=>HOURS[i])+'</select></div>'+
      '<button data-zw="reroll" hidden></button>')+
    '<div class="zw-report"></div></section><section class="zw-grid" aria-label="紫微十二宫"></section></div>'+
    '<footer><small>下滑看批语　点宫查星曜　'+TYPES.map(seal).join("")+'</small>'+
    '<button data-zw="cancel">'+(view?"返回":"暂离")+'</button>'+
    (view?"":'<button data-zw="confirm">'+(editableName?"定命 · 踏入仙途":"确认本命盘")+'</button>')+'</footer></div>';
}

// 起盘只维护草稿。离开、切卷、取消均不写存档，确认时由调用方统一发信物并保存。
export function openZiwei(G,{mode="new",onConfirm,onCancel,reading}={}) {
  if(G.ziweiOpen) return G.ziweiClose;
  const owner=G.S, view=mode==="view", creating=mode==="new";
  const saved=creating?null:owner?.ziwei;
  if(view && !saved) { G.ui.toast("去青云镇请吴瞎子或阿萤起盘"); return; }
  const root=document.createElement("div"), previous=document.activeElement;
  root.id="ziwei-dialog"; root.tabIndex=-1;
  root.setAttribute("role","dialog"); root.setAttribute("aria-modal","true");
  root.setAttribute("aria-labelledby","zw-heading");
  root.innerHTML=shell(view,creating);
  const get=sel=>root.querySelector(sel);
  const field=key=>get('[name="'+key+'"]'), action=k=>get('[data-zw="'+k+'"]');
  const sample=saved?.birth || {year:2000,month:1,day:4,hour:4,gender:"male"};
  let random=false, ticket=null, left=3, chart, closed=false, castTimer=0;
  function pulseCast() {
    root.classList.remove("zw-casting");
    void root.offsetWidth;
    root.classList.add("zw-casting");
    clearTimeout(castTimer);
    castTimer=setTimeout(()=>root.classList.remove("zw-casting"),580);
  }
  function days(requested) {
    const n=new Date(Date.UTC(+field("year").value,+field("month").value,0)).getUTCDate();
    field("day").innerHTML=opts(1,n,i=>i+" 日");
    field("day").value=Math.min(n,requested||1);
  }
  if(!view) {
    field("name").value=creating?"":owner.name;
    for(const key of ["year","month","hour","gender"]) field(key).value=sample[key];
    days(sample.day);
  } else {
    get(".zw-owner").textContent=owner.name+" · "+(sample.gender==="female"?"女":"男")+" · "+
      sample.year+" 年 "+sample.month+" 月 "+sample.day+" 日";
  }
  function draw() {
    if(view) chart=makeChart(sample);
    else {
      action("custom").setAttribute("aria-pressed",String(!random));
      action("roll").setAttribute("aria-pressed",String(random));
      get(".zw-fields").hidden=random;
      action("reroll").hidden=!random;
      action("reroll").disabled=!left;
      action("reroll").textContent=left?"逆天改签 · 余 "+left+" 次":"三签已尽";
      const b=random?ticket:{
        year:+field("year").value,month:+field("month").value,day:+field("day").value,
        hour:+field("hour").value,mode:"custom"
      };
      chart=makeChart({...b,gender:field("gender").value});
      chart.rerollsLeft=left;
    }
    const l=chart.lunar, b=chart.birth;
    get(".zw-date").textContent=(random?b.year+"."+b.month+"."+b.day+"　":"")+l.ganzhi+"年 "+
      (l.isLeap?"闰":"")+moon(l.month)+"月"+dayName(l.day)+" · "+BRANCH[b.hour]+"时";
    get(".zw-report").innerHTML=report(chart,!creating && owner.flags.zwRebel,view?owner.q:null);
    if(reading?.length) {
      const note=document.createElement("blockquote");
      note.textContent=reading.join("　");
      get(".zw-report").prepend(note);
    }
    get(".zw-grid").innerHTML=chartCells(chart);
    center(root,chart,0);
  }
  function finish(confirm=false) {
    if(closed) return;
    closed=true;
    const name=creating ? field("name").value.replace(/[<>&\x00-\x1f]/g,"").trim()||"无名子" : owner?.name;
    clearTimeout(castTimer);
    window.removeEventListener("keydown",keys,true);
    root.remove();
    G.ziweiOpen=false;
    G.ziweiClose=null;
    G.input?.reset();
    if(previous?.isConnected) previous.focus({preventScroll:true});
    if(!creating && G.S!==owner) return;
    if(confirm && !view) onConfirm?.(chart,name);
    else onCancel?.();
  }
  function keys(e) {
    e.stopImmediatePropagation();
    if(e.key==="Escape" && !e.isComposing) { e.preventDefault(); finish(); }
    if(e.key!=="Tab") return;
    const tabbable=Array.from(root.querySelectorAll("button:enabled,select,input,[tabindex='0']")).filter(el=>el.offsetWidth);
    const i=tabbable.indexOf(document.activeElement);
    if(i<0 || (e.shiftKey?i===0:i===tabbable.length-1)) {
      e.preventDefault();
      tabbable[e.shiftKey?tabbable.length-1:0]?.focus();
    }
  }
  root.addEventListener("click",e=>{
    const btn=e.target.closest("button");
    if(!btn || btn.disabled) return;
    if(btn.hasAttribute("data-palace")) return center(root,chart,+btn.dataset.palace);
    switch(btn.dataset.zw) {
      case "cancel":return finish();
      case "confirm":return finish(true);
      case "custom":random=false; break;
      case "roll":
        random=true;
        ticket ||= rollBirth();
        pulseCast();
        break;
      case "reroll":
        if(!random || !left) return;
        ticket=rollBirth();left--;
        pulseCast();
        break;
      default:return;
    }
    draw();
  });
  root.addEventListener("change",e=>{
    if(!e.target.matches("select")) return;
    if(["year","month"].includes(e.target.name)) days(+field("day").value);
    draw();
  });
  draw();
  G.ziweiOpen=true;
  G.ziweiClose=()=>finish();
  G.input?.reset();
  document.body.appendChild(root);
  root.focus({preventScroll:true});
  window.addEventListener("keydown",keys,true);
  return G.ziweiClose;
}
