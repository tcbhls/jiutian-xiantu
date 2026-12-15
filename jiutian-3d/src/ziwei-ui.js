import { ZIWEI_LINES } from "./ziwei-lines.js";
import { BRANCH, makeChart, rollBirth } from "./ziwei-engine.js";
import { TOKENS, DESTINY_QUESTS, questOf } from "./ziwei-data.js";
import { fate } from "./ziwei-bonus.js";
import { ZIWEI_STYLE } from "./ziwei-style.js";

// 星盘格位按传统上南下北，巳午未申居首行；中宫实时绘制所选宫位的【三方四正】星轨连线。
const SQUARE=[14,13,12,8,4,0,1,2,3,7,11,15];
const SCHOOLS={sword:"剑修",saber:"刀修",rod:"棍修",gourd:"剑葫",mage:"法修",body:"体修"};
const PORTENTS={
  emperor:["帝","紫府帝星","竹板一裂，潜龙始闻雷。","去青云镇西街找吴瞎子，问问断板里藏着的两枚残印。"],
  wolf:["煞","杀破狼煞","一刃开长夜，孤星照大荒。","有人在镇外南坡打听你的刀法。赴约，去会一会三路宿敌。"],
  star:["星","机月天机","残卷无一字，借得满天星。","去天机城找阿萤和沈砚秋，循着星图破解三处奇阵。"],
  peach:["鸾","红鸾贪狼","红丝一缕系，灯下故人来。","在青云镇的花灯下求一支签，再到蓬莱月下照见旧缘。"]
};
const JU={
  2:"水灵澄明 · 灵力上限 +12%，冰水功法与身法冷却缩短 6%。",
  3:"青木逢春 · 气血恢复与灵田产量 +20%，医木功法回血 +15%。",
  4:"庚金百炼 · 基础攻击 +8%，暴击率 +4%，锻造经验额外加成。",
  5:"厚土载物 · 气血上限 +14%，减伤 +4%，霸体抗打断大幅增强。",
  6:"离火燎原 · 暴击伤害 +16%，火雷系功法威力 +10%。"
};
const FIT_META={
  "天命极契":[3,"极契 +12%"],
  "契合":[2,"契合 +6%"],
  "常态":[1,"常态"]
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
const clamp=(v,a,b)=>v<a?a:v>b?b:v;

function anchorOf(branch) {
  const k=SQUARE[branch], col=k%4, r=Math.floor(k/4);
  return [clamp(col*100-50,4,196), clamp(r*100-50,4,196)];
}

function raysSvg(z,index) {
  const p=z.palaces[index], opp=z.palaces[(index+6)%12], t1=z.palaces[(index+4)%12], t2=z.palaces[(index+8)%12];
  const [px,py]=anchorOf(p.branch), [ox,oy]=anchorOf(opp.branch);
  const [x1,y1]=anchorOf(t1.branch), [x2,y2]=anchorOf(t2.branch);
  return '<svg class="zw-rays" viewBox="0 0 200 200" preserveAspectRatio="none" aria-hidden="true">'+
    '<polygon points="'+px+','+py+' '+x1+','+y1+' '+x2+','+y2+'" fill="rgba(245,200,106,.05)" stroke="#ecc271" stroke-opacity=".42" stroke-width="1.15"/>'+
    '<line x1="'+px+'" y1="'+py+'" x2="'+ox+'" y2="'+oy+'" stroke="#89d9ff" stroke-opacity=".68" stroke-width="1.35" stroke-dasharray="4 3"/>'+
    '<circle cx="'+px+'" cy="'+py+'" r="3.4" fill="#ffe89e"/>'+
    '<circle cx="'+ox+'" cy="'+oy+'" r="2.6" fill="#92deff"/>'+
    '<circle cx="'+x1+'" cy="'+y1+'" r="2.3" fill="#e9be6e"/>'+
    '<circle cx="'+x2+'" cy="'+y2+'" r="2.3" fill="#e9be6e"/></svg>';
}

function report(z,rebel,quests,tab) {
  const [glyph,line,verse,preview]=PORTENTS[z.destinyLine];
  const token=TOKENS[z.destinyLine], id=questOf(z.destinyLine), task=DESTINY_QUESTS[id];
  const status=quests?.[id], clue=status==="done"?"宿命已结，专属信物已载入行囊。":task.steps[status]?.d || preview;
  const {sihua:h,schoolFit:fit}=z;
  const school=key=>Object.keys(fit).filter(k=>fit[k]===key).map(k=>SCHOOLS[k]).join("、");
  const bonus=fate({ziwei:z});
  const matched=z.patterns.map(k=>ZIWEI_LINES.patterns?.[k]).filter(Boolean);
  const primary=matched[0];
  const poems=matched.filter(p=>p.verse).map(p=>"<b>【"+p.epithet+"】</b>"+p.verse);
  const hint=primary?.hint || preview;
  const effect=(key,active,description)=>active?row(seal(key)+h[key].palace,description):"";
  const tabBtn=(k,lb)=>'<button type="button" data-zw-tab="'+k+'" class="'+(tab===k?"on":"")+'">'+lb+'</button>';

  return '<div class="zw-crest">'+
      '<div class="zw-fate"><span class="zw-badge">'+glyph+'</span><strong>'+line+'</strong>'+
      '<span class="zw-ju-pill">'+z.wuxingJuName+'</span><em>'+token+'</em></div>'+
      '<div class="zw-pat-title"><span>'+(z.patterns.join(" · ") || z.mingStars.join("、")+"守命")+'</span>'+
      (primary?.epithet?'<span class="zw-epi">'+primary.epithet+'</span>':"")+'</div>'+
      '<blockquote class="zw-poem">'+(poems.join("<br>")||verse)+'</blockquote>'+
      '<p class="zw-hint">'+hint+'</p>'+
    '</div>'+
    '<div class="zw-subtabs" role="tablist" aria-label="命书分卷">'+
      tabBtn("build","灵根 · 流派")+tabBtn("stars","四化 · 宿命")+tabBtn("all","全卷总览")+
    '</div>'+
    '<div class="zw-card zw-sec-build">'+
      '<h4>先天灵根与六道适配</h4>'+
      '<p>'+JU[z.wuxingJu]+'</p>'+
      '<div class="zw-fit">'+Object.entries(SCHOOLS).map(([sid,name])=>{
        const [rating,tag]=FIT_META[fit[sid]] || [1,"常态"];
        return '<div class="zw-fit-item zw-fit'+rating+'" title="'+fit[sid]+'">'+
          '<strong>'+name+' '+"✦".repeat(rating)+"·".repeat(3-rating)+'</strong>'+
          '<small>'+tag+'</small></div>';
      }).join("")+'</div>'+
      '<p><b>'+school("天命极契")+'</b> 极契（伤害 +12%，斩敌五人可提前自悟真解）；<b>'+school("契合")+'</b> 契合（伤害 +6%，耗灵 −8%）。非极契兵刃斩首领可证道<b>【逆天改命】</b>。</p>'+
      (rebel?row("逆天改命","已证道 · 全流派伤害 +5%，暴击率 +3%。"):"")+
    '</div>'+
    '<div class="zw-card zw-sec-stars">'+
      '<h4>专属宿命支线</h4>'+
      '<div class="zw-row"><b>'+task.n+'</b><span>'+clue+'</span></div>'+
      '<h4>生年四化与宫位机缘</h4>'+
      '<div class="zw-sihua-grid">'+TYPES.map(t=>row(seal(t)+h[t].star,"化"+t+"入"+h[t].palace)).join("")+'</div>'+
      effect("禄",bonus.lu,"财禄临垣：斩敌与悬赏灵石 +18%，赌石拍卖更易捡漏。")+
      effect("权",bonus.quan,"化权执柄：重击破招与首领压制伤害 +10%。")+
      effect("科",bonus.ke,"化科通明：打坐吐纳与功法参悟效率 +15%。")+
      row(seal("忌")+h["忌"].palace,"凶中藏机：承伤 +5%，气血低于 35% 触发【破釜煞燃】攻速与攻击 +18%。")+
      (bonus.love?row("夫妻红鸾","红颜好感与情意获取 +20%，佳人偶遇权重提升。"):"")+
      (bonus.travel?row("迁移天马","移速 +5%，野外江湖奇遇 +25%，身法冷却缩短 5%。"):"")+
    '</div>';
}

function chartCells(z) {
  return z.palaces.map((p,i)=>{
    const k=SQUARE[p.branch], borrowed=!p.stars.length;
    const cls="zw-house"+(p.isMing?" zw-ming":"")+(p.isShen?" zw-shen":"");
    return '<button type="button" data-palace="'+i+'" class="'+cls+'" '+
      'style="grid-area:'+(1+Math.floor(k/4))+" / "+(1+k%4)+'" aria-label="'+p.name+' '+p.ganzhi+' '+starNames(p)+'">'+
      '<span class="zw-pn"><b>'+(p.isMing?"命宫":p.name.slice(0,-1))+'</b>'+
        (p.isShen?'<span class="zw-shen-tag">身</span>':"")+
        '<span class="zw-rel-tag"></span>'+
        '<small>'+p.ganzhi+'</small></span>'+
      '<span class="zw-stars'+(borrowed?" zw-borrow":"")+'">'+(borrowed?"借 ":"")+
        (borrowed?p.borrowedStars:p.stars).join(" ")+'</span>'+
      '<span class="zw-foot">'+p.sihua.map(h=>seal(h.type)).join("")+
        '<small>'+p.auxStars.join(" ")+'</small></span></button>';
  }).join("")+'<div class="zw-center" aria-live="polite"></div>';
}

function center(root,z,index) {
  const oppIdx=(index+6)%12, tri1=(index+4)%12, tri2=(index+8)%12;
  for(const cell of root.querySelectorAll("[data-palace]")) {
    const idx=Number(cell.dataset.palace);
    const isOpp=idx===oppIdx, isTri=idx===tri1 || idx===tri2;
    cell.setAttribute("aria-pressed",String(idx===index));
    cell.classList.toggle("zw-opp",isOpp);
    cell.classList.toggle("zw-tri",isTri);
    const tag=cell.querySelector(".zw-rel-tag");
    if(tag) tag.textContent=isOpp?"对":isTri?"合":"";
  }
  const p=z.palaces[index], opp=z.palaces[oppIdx], a=z.palaces[tri1], b=z.palaces[tri2];
  root.querySelector(".zw-center").innerHTML='<div class="zw-wheel"></div>'+raysSvg(z,index)+
    '<div class="zw-reading">'+
      '<span class="zw-c-head">'+p.ganzhi+' · '+p.name+(p.isShen?" · 身宫":"")+'</span>'+
      '<strong>'+starNames(p)+'</strong>'+
      '<span class="zw-c-aux">'+(p.auxStars.join(" · ")||"无辅煞杂曜")+'</span>'+
      (p.sihua.length?'<span>'+p.sihua.map(h=>h.star+" "+seal(h.type)).join(" ")+'</span>':"")+
      '<span class="zw-c-rel">对宫 '+opp.name.slice(0,-1)+'('+opp.ganzhi+') · 三合 '+a.name.slice(0,-1)+'/'+b.name.slice(0,-1)+'</span>'+
    '</div>';
}

function shell(view,editableName) {
  return '<style>'+ZIWEI_STYLE+'</style><div class="zw-frame">'+
    '<header><div class="zw-title-wrap"><span class="zw-seal-top">命</span>'+
      '<h2 id="zw-heading">'+(view?"紫微天盘 · 本命星枢":"天机问命 · 紫微起盘")+'</h2></div>'+
      '<span class="zw-date"></span></header>'+
    '<div class="zw-content"><section class="zw-scroll" tabindex="0">'+
    (view?'<div class="zw-owner"></div>':
      '<div class="zw-altar">'+
        '<div class="zw-line"><label for="zw-name">道号</label><input id="zw-name" name="name" maxlength="12" autocomplete="off" placeholder="无名子"'+
        (editableName?"":" readonly")+'><select aria-label="命造" name="gender"><option value="male">乾造 · 男</option><option value="female">坤造 · 女</option></select></div>'+
        '<div class="zw-ways"><button type="button" data-zw="custom">✦ 自选生辰排盘</button><button type="button" data-zw="roll">✦ 摇签随机问命</button></div>'+
        '<div class="zw-fields"><select name="year" aria-label="公历年">'+opts(1940,101,i=>i+" 年")+'</select>'+
        '<select name="month" aria-label="公历月">'+opts(1,12,i=>i+" 月")+'</select><select name="day" aria-label="公历日"></select>'+
        '<select name="hour" aria-label="时辰">'+opts(0,12,i=>HOURS[i])+'</select></div>'+
        '<button type="button" data-zw="reroll" hidden></button>'+
      '</div>')+
    '<div class="zw-report"></div></section><section class="zw-grid" aria-label="紫微十二宫"></section></div>'+
    '<footer><small>点十二宫观三方四正星轨　'+TYPES.map(seal).join("")+'</small>'+
    '<button type="button" data-zw="cancel">'+(view?"合卷返回":"暂离")+'</button>'+
    (view?"":'<button type="button" data-zw="confirm">'+(editableName?"定命 · 踏入仙途":"确认本命盘")+'</button>')+'</footer></div>';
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
  let tab = innerHeight <= 540 ? "build" : "all";
  root.dataset.tab = tab;
  root.innerHTML=shell(view,creating);
  const get=sel=>root.querySelector(sel);
  const field=key=>get('[name="'+key+'"]'), action=k=>get('[data-zw="'+k+'"]');
  const sample=saved?.birth || {year:2000,month:1,day:4,hour:4,gender:"male"};
  let random=false, ticket=null, left=3, chart, closed=false, castTimer=0, activePalace=0;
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
    get(".zw-owner").textContent="命主："+owner.name+" · "+(sample.gender==="female"?"坤造（女）":"乾造（男）")+" · 公历 "+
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
      action("reroll").textContent=left?"◈ 逆天改签 · 尚余 "+left+" 次":"三签已尽 · 天命落定";
      const b=random?ticket:{
        year:+field("year").value,month:+field("month").value,day:+field("day").value,
        hour:+field("hour").value,mode:"custom"
      };
      chart=makeChart({...b,gender:field("gender").value});
      chart.rerollsLeft=left;
    }
    root.dataset.line=chart.destinyLine;
    root.dataset.tab=tab;
    const l=chart.lunar, b=chart.birth;
    get(".zw-date").textContent=(random?b.year+"."+b.month+"."+b.day+" · ":"")+l.ganzhi+"年 "+
      (l.isLeap?"闰":"")+moon(l.month)+"月"+dayName(l.day)+" · "+BRANCH[b.hour]+"时";
    get(".zw-report").innerHTML=report(chart,!creating && owner.flags.zwRebel,view?owner.q:null,tab);
    if(reading?.length) {
      const note=document.createElement("blockquote");
      note.className="zw-npc-note";
      note.textContent=reading.join("　");
      get(".zw-report").prepend(note);
    }
    get(".zw-grid").innerHTML=chartCells(chart);
    center(root,chart,activePalace);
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
    if(btn.hasAttribute("data-palace")) {
      activePalace=+btn.dataset.palace;
      return center(root,chart,activePalace);
    }
    if(btn.hasAttribute("data-zw-tab")) {
      tab=btn.dataset.zwTab;
      root.dataset.tab=tab;
      for(const b of root.querySelectorAll("[data-zw-tab]")) b.classList.toggle("on",b.dataset.zwTab===tab);
      return;
    }
    switch(btn.dataset.zw) {
      case "cancel":return finish();
      case "confirm":return finish(true);
      case "custom":random=false; activePalace=0; break;
      case "roll":
        random=true; activePalace=0;
        ticket ||= rollBirth();
        pulseCast();
        break;
      case "reroll":
        if(!random || !left) return;
        ticket=rollBirth(); left--; activePalace=0;
        pulseCast();
        break;
      default:return;
    }
    draw();
  });
  root.addEventListener("change",e=>{
    if(!e.target.matches("select")) return;
    if(["year","month"].includes(e.target.name)) days(+field("day").value);
    activePalace=0;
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
