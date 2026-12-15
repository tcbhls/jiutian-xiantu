// 所有必杀共用演出时钟，不向战斗定时器注入延时；取消、切图和后台切换即时复位。
import { ZIWEI_LINES } from "./ziwei-lines.js";
import { portraitUrl } from "./portrait.js";
import { createArcHud } from "./combat-hud.js";
import { createFoliage } from "./world-foliage.js";

// assets/cutin/ 的片名取武器编号、w_ruyi_5/6、bond_角色编号、gate_境界拼音或 boss_首领编号。
// 构建时生成可用视频清单；未收录的招式不发请求，直接显示立绘。
const CLIPS=typeof __CUTIN_CLIPS__==="undefined"?{}:__CUTIN_CLIPS__;
const MODE="jt3d.cutin.mode";
const SOULS={ay:"阿萤",ycs:"云裳",gqh:"顾青禾",lsn:"柳三娘",jsh:"纪霜",jxm:"季小满",zfy:"祝绯烟"};
const GATES={"金丹":"jindan","元婴":"yuanying","化神":"huashen"};
const BOSS_LOOK={boss:"boss",shenmo:"sm",hanchong_boss:"hc",syq_boss:"syq",lpp_boss:"lpp",licang:"licang",blood_lord:"blood_lord"};
const TINT={bond:"#adffee",weapon:"#ffd074",gate:"#d0adff",boss:"#ff785b"};
const OPTIONS={full:"完整演出",simple:"精简闪切",off:"关闭"};
const CSS=`
#jt-cut{position:absolute;inset:0;z-index:38;pointer-events:none;overflow:hidden;isolation:isolate;
  display:flex;align-items:center;justify-content:center;animation:jt-mist var(--life) linear both}
#jt-cut .blade{position:relative;width:106%;flex-shrink:0;height:43vmin;transform:rotate(-5deg);
  background:linear-gradient(160deg,#a66529,var(--accent) 30%,#fffbca 45%,#d18b42 75%,var(--accent));
  clip-path:polygon(0 7%,21% 3%,12% 5%,47% 0,98% 3%,80% 5%,100% 3%,100% 88%,57% 99%,81% 93%,25% 99%,0 96%);
  animation:jt-slash var(--life) cubic-bezier(.2,.8,.3,1) both}
#jt-cut .ink{position:absolute;inset:1.4vmin 0 2.3vmin;overflow:hidden;
  background:radial-gradient(ellipse at 28% 50%,#348c8977,transparent 50%),linear-gradient(93deg,#17191c,#122127 48%,#0d1119)}
#jt-cut .ink:before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(112deg,transparent 0 15%,#ffeda71a 16%,transparent 17% 26%);
  animation:jt-sweep var(--life) ease-out both}
#jt-cut video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.7}
#jt-cut .moon{position:absolute;left:12%;top:-6vmin;width:48vmin;height:48vmin;border-radius:50%;
  border:.6vmin solid var(--accent);box-shadow:0 0 0 1.5vmin #fff1b426,inset 0 0 7vmin #ffdb8d30;
  opacity:.56;outline:1px dashed #fff1aa;outline-offset:2vmin}
#jt-cut .seals{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
  font:900 27vmin KaiTi,STKaiti,serif;color:var(--accent)}
#jt-cut .figure{position:absolute;left:5%;top:-9vmin;height:77vmin;width:42%;object-fit:contain;object-position:50% 0;
  image-rendering:pixelated;filter:drop-shadow(1.4vmin 0 0 #ffe5a433);animation:jt-figure var(--life) ease-out both}
#jt-cut .eye{position:absolute;left:13%;top:42%;width:24%;height:.6vmin;box-shadow:0 0 1.5vmin var(--accent);
  background:linear-gradient(90deg,transparent,var(--accent),white,var(--accent),transparent);
  animation:jt-eye var(--life) ease-out both}
#jt-cut .script{position:absolute;right:8%;top:50%;text-align:right;line-height:1.22;
  animation:jt-script var(--life) cubic-bezier(.16,.87,.18,1) both}
#jt-cut .seal{display:inline-block;writing-mode:vertical-rl;vertical-align:middle;letter-spacing:.12em;margin-right:1.4vmin;
  background:#9b2a20;color:#ffe3be;outline:1px solid #de8e77;outline-offset:-2px;font-size:2.1vmin;padding:.35em .23em}
#jt-cut strong{font:italic 900 min(10vmin,var(--font)) KaiTi,STKaiti,"Kaiti SC",serif;color:#fff2cb;
  vertical-align:middle;letter-spacing:-.06em;text-shadow:.45vmin .5vmin #7b3c22,0 0 2vmin #090605}
#jt-cut small{display:block;font:3.25vmin "Fusion Pixel",serif;color:var(--accent);letter-spacing:.25em;margin-bottom:.6vmin}
#jt-cut .verse{display:block;font:italic 3.65vmin KaiTi,STKaiti,serif;color:#fff2cb;letter-spacing:.12em;margin-top:1vmin;text-shadow:0 1px 4px #110e0a}
#jt-cut .verse:empty{display:none}
#jt-cut .script:after{display:block;content:"";height:1px;background:linear-gradient(95deg,transparent,var(--accent));margin-top:.6vmin}
#jt-cut .glints{position:absolute;inset:0;animation:jt-sweep var(--life) ease-out both}
#jt-cut .glints i{position:absolute;height:.3vmin;width:7%;background:linear-gradient(90deg,transparent,var(--accent) 90%,white)}
@media (orientation:portrait) {
  #jt-cut .blade{height:50vmin}
  #jt-cut .figure{left:-9%;width:60%;top:-3vmin}
  #jt-cut .moon{left:0}
  #jt-cut .eye{left:4%;width:30%}
}
@keyframes jt-mist{0%,100%{opacity:0}7%,79%{opacity:1}}
@keyframes jt-slash{0%{transform:rotate(-5deg) scaleY(.03) translateX(-100%)}10%{transform:rotate(-5deg) scaleY(.04)}
  28%,78%{transform:rotate(-5deg) scaleY(1)}100%{transform:rotate(-5deg) scaleY(.05) translateX(70%)}}
@keyframes jt-figure{0%,6%{transform:translateX(-85%)}27%{transform:translateX(-2%)}100%{transform:translateX(7%)}}
@keyframes jt-script{0%,8%{transform:translate(65%,-50%);opacity:0}26%,83%{transform:translate(0,-50%);opacity:1}
  100%{transform:translate(-8%,-50%);opacity:0}}
@keyframes jt-eye{0%,23%,60%,100%{opacity:0;transform:scaleX(.1)}34%{opacity:1;transform:scaleX(1.5)}}
@keyframes jt-sweep{from{transform:translateX(-65%)}to{transform:translateX(55%)}}
@media(prefers-reduced-motion:reduce){#jt-cut .glints,#jt-cut .eye{display:none}
 #jt-cut .blade,#jt-cut .figure,#jt-cut .script,#jt-cut .ink:before{animation:none}#jt-cut .script{transform:translateY(-50%)}}
`;

// 题词与台词可独立润色，招式实名始终取自本次实际施放的技能。
function inscription(kind,key) {
  const lines=ZIWEI_LINES.cutinTitles;
  if(kind==="bond") return lines?.companions?.[key.slice(5)];
  if(kind==="gate") return lines?.tribulation?.[key.slice(5)];
  if(kind==="boss") return lines?.bosses?.[key.slice(5)];
  if(key.startsWith("w_ruyi_")) return lines?.ruyi?.["stage"+key.slice(7)];
  return lines?.weapons?.[key];
}

function makeBanner(kind,title,subtitle,look,life,words) {
  const e=document.createElement("div");
  e.id="jt-cut";e.setAttribute("aria-hidden","true");
  e.style.setProperty("--accent",TINT[kind]);
  e.style.setProperty("--life",life+"s");
  e.style.setProperty("--font",Math.min(10,49/Math.max(1,title.length))+"vw");
  e.innerHTML='<div class="blade"><div class="ink"><div class="moon"><div class="seals"></div></div>'+
    '<div class="glints"></div><div class="script"><small></small><span class="seal"></span><strong></strong><span class="verse"></span></div></div></div>';
  const ink=e.querySelector(".ink"),glints=ink.querySelector(".glints");
  const seal={bond:"同心",weapon:"奥义",gate:"破境",boss:"魔变"}[kind];
  ink.querySelector(".seal").textContent=words?.seal || seal;
  ink.querySelector(".verse").textContent=words?.line || "";
  ink.querySelector("strong").textContent=title;
  ink.querySelector("small").textContent=subtitle;
  const url=portraitUrl(look);
  if(url) {
    const fig=new Image(), eye=document.createElement("span");
    fig.className="figure";fig.src=url;fig.alt="";eye.className="eye";
    glints.before(fig,eye);
  } else ink.querySelector(".seals").textContent="煞";
  for(let n=0;n<20;n++) {
    const spark=document.createElement("i");
    spark.style.cssText="left:"+(n*37%113-7)+"%;top:"+(n*67%97)+"%;opacity:"+(n%4+1)*.21;
    glints.append(spark);
  }
  return e;
}

export function createCutin(G) {
  let mode="simple", active=null, rendering=true, lastKey="";
  try {
    const m=localStorage.getItem(MODE);
    if(Object.hasOwn(OPTIONS,m)) mode=m;
  } catch {}
  const sheet=document.createElement("style");
  sheet.textContent=CSS;document.head.append(sheet);
  const arc=createArcHud(G), field=createFoliage(G);
  const skip=()=>stop();
  function stop() {
    if(!active) return;
    const {el,video}=active;
    active=null;
    window.removeEventListener("pointerdown",skip,true);
    if(video) {
      video.onerror=null;
      video.pause();video.removeAttribute("src");video.load();
    }
    el.remove();
    G.gfx.setFocus(1);
  }
  function reset() { stop();arc.reset();lastKey=""; }
  document.addEventListener("visibilitychange",()=>{if(document.hidden) stop();});
  window.addEventListener("pagehide",stop);
  function setMode(next) {
    if(!Object.hasOwn(OPTIONS,next)) return;
    stop();mode=next;
    try { localStorage.setItem(MODE,mode); } catch {}
  }
  function settings(acts,reopen) {
    const select=(text,selected,fn)=>{
      const n=acts.push(()=>{fn();reopen();})-1;
      return '<button class="op'+(selected?' on':'')+'" data-i="'+n+'" aria-pressed="'+selected+'">'+text+'</button>';
    };
    const choices=Object.entries(OPTIONS).map(([k,n])=>select(n,mode===k,()=>setMode(k)));
    return '<p><b>必杀特写</b> · 点击画面可跳过</p><div class="row">'+choices.join("")+'</div>'+
      '<div class="li"><b>地被画质</b><div>'+select("精致",field.high(),()=>field.quality(true))+
      select("流畅",!field.high(),()=>field.quality(false))+'</div></div>';
  }
  function show(kind,key,title,subtitle,look,manual=false) {
    lastKey=key;
    if(mode==="off" || !G.isPlay() || G.P.dead || (!manual && document.hidden)) return false;
    // 无渲染模拟和自动化回归仍经过同一触发点，但不参与时间缩放。
    if(!manual && (!rendering || window.__jt?.paused || navigator.webdriver || /HeadlessChrome/.test(navigator.userAgent))) return false;
    if(!manual && (G.ui.dlgOpen || G.ui.panelOpen)) return false;
    // 连续触发不叠时停；同帧的首领觉醒不盖住玩家刚释放的必杀。
    if(active && kind==="boss" && active.t<.56) return false;
    const frozen=active && active.t<.45;
    stop();
    const clip=mode==="full" && CLIPS[key];
    const life=clip?1.8:mode==="full"?1.08:.8;
    const el=makeBanner(kind,title,subtitle,look,life,inscription(kind,key));
    el.dataset.key=key;
    const shot=active={el,life,t:0,freeze:frozen?0:.14,video:null};
    document.getElementById("ui").append(el);
    window.addEventListener("pointerdown",skip,true);
    if(clip) {
      const video=shot.video=document.createElement("video");
      video.muted=true;video.playsInline=true;video.preload="auto";
      video.setAttribute("muted","");video.setAttribute("playsinline","");
      const fallback=()=>{
        if(active!==shot) return;
        video.onerror=null;video.remove();shot.life=1.08;el.style.setProperty("--life","1.08s");
      };
      video.onerror=fallback;
      el.querySelector(".ink").prepend(video);video.src=clip;
      try { video.play()?.catch(fallback); } catch { fallback(); }
    }
    return true;
  }
  function frame(dt,draw) {
    rendering=!!draw;
    if(!active) return dt;
    if(!draw || G.ui.dlgOpen || G.ui.panelOpen || G.P.dead || !G.isPlay()) {stop();return dt;}
    const s=active;
    s.t+=dt;
    if(s.t>=s.life) { stop();return dt; }
    const p=s.t/s.life;
    G.gfx.setFocus(1+.092*Math.min(1,p/.19)*Math.pow(1-p,1.45));
    const frozen=Math.min(s.freeze,dt);
    s.freeze-=frozen;
    // 保留极小正步长，避免角色速度按帧时长求商时出现无穷值。
    return dt-frozen*.991;
  }
  function draw(dt,visible) {
    if(!visible) return;
    field.update(dt);
    arc.draw(dt);
  }
  const hero=()=>G.S?.sect?.joined?"hero_sect":"hero";
  function weapon(title) {
    const s=G.S, rod=s.eq.w==="w_ruyi";
    if(rod && s.ruyi<5) return false;
    return show("weapon",rod?"w_ruyi_"+s.ruyi:s.eq.w,title,"神兵器灵",hero());
  }
  return {
    frame,draw,reset,settings,weapon,skip,
    bond:(id,title)=>show("bond","bond_"+id,title,(SOULS[id]||"道侣")+" · 同心合击",id),
    boss:f=>f.d.boss && !f.duel && show("boss","boss_"+f.kind,f.d.n,"煞气觉醒",BOSS_LOOK[f.kind]),
    tribulation:gate=>show("gate","gate_"+GATES[gate],gate+"已成","雷劫 · 破境",hero()),
    preview:(kind="weapon",key="w_ruyi_6",name="九转定海·万钧神珍")=>show(kind,key,name,"神兵器灵",hero(),true),
    state:()=>({mode,lastKey,active:!!active,high:field.high()})
  };
}
