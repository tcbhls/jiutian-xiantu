import { unlocked } from "./dev-rules.js";
// 红尘进度按存档隔离；偏好按设备保存。回忆只记事件键，重读时重新按当前档位取文。
import { PEOPLE, ACTIVITIES, scene } from "./red-dust-text.js";
import { REALMS } from "./data.js";
import { addQy, relOf, STAGES } from "./relation.js";
import { record, owns, clamp } from "./runtime.js";
import { timeOf } from "./daytime.js";
import { portraitUrl } from "./portrait.js";
import { BOND_ICONS } from "./companion-bond.js";

const BAN = new Set(["sxc","yd"]);
const names = ["清水·点到为止","微醺·半遮半掩","浓情·不加删节"];
const roster = ["gqh","ycs","ay","lsn","jsh","jxm","zfy"];
const valid = id => roster.includes(id) && !BAN.has(id) && PEOPLE[id]?.adult === true && PEOPLE[id].age >= 20;
const pref = "jt3d.dust.level";
let level = 0;
try {
  const v = localStorage.getItem(pref);
  level = Math.trunc(clamp(v == null ? Number(localStorage.getItem("xxEro") || 1)-1 : Number(v),0,2));
} catch {}
function setLevel(n) {
  level = Math.trunc(clamp(n,0,2));
  try { localStorage.setItem(pref,String(level)); } catch {}
}
const list = a => Array.isArray(a) ? a : [];
const letterKeys = ["letter0","letter1","letter2"];
const extraScenes = new Map();
export function registerMemories(entries) {
  for (const [key,entry] of Object.entries(entries)) extraScenes.set(key,entry);
}
const title = key => owns(ACTIVITIES,key) ? ACTIVITIES[key].n : letterKeys.includes(key) ?
  "千里情笺 · "+(letterKeys.indexOf(key)+1) : extraScenes.get(key)?.n;

export function migrateDust(s) {
  const d = s.dust = record(s.dust) ? s.dust : {};
  const eligible = id => valid(id) && (unlocked(s) || !(id === "jxm" && (s.flags.jxmFallen || s.flags.jwyRobbed)));
  if (!eligible(s.flags.daolv)) delete s.flags.daolv;
  d.partners = [...new Set([...list(d.partners),s.flags.daolv].filter(eligible))];
  if (d.partners.length) s.flags.daolv ||= d.partners[0];
  for (const key of ["met","tokens","cold","letters","dates"]) if (!record(d[key])) d[key]={};
  for (const id of roster) {
    if (!eligible(id)) continue;
    if (s.fav[id] != null || s.rel[id] || d.partners.includes(id)) d.met[id]=1;
    if (d.partners.includes(id)) relOf(s,id).stage = 4;
    d.cold[id] = Math.floor(clamp(d.cold[id],0,timeOf(s.clock).day+6));
    d.letters[id] = Math.floor(clamp(d.letters[id],0,3));
  }
  if (s.comp && (!eligible(s.comp) || (s.comp==="ay" && !unlocked(s) && !s.flags.ayEyeCured))) s.comp=null;
  d.mind = Math.floor(clamp(d.mind,0,100)); d.cult = clamp(d.cult,0,.12);
  const seen = new Set();
  s.memo = list(s.memo).filter(m => {
    if (!record(m) || !eligible(m.id) || !title(m.key) || seen.has(m.id+":"+m.key)) return false;
    seen.add(m.id+":"+m.key); return true;
  }).map(m=>({id:m.id,key:m.key,day:Math.floor(clamp(m.day,1,1e8))}));
}

export function createRedDust(G) {
  const {P,ui,today} = G;
  const S = () => G.S, state = () => S().dust;
  const info = id => valid(id) ? PEOPLE[id] : null;
  const eligible = id => !!info(id) && (unlocked(S()) || !(id==="jxm" && (S().flags.jxmFallen || S().flags.jwyRobbed)));
  const met = id => eligible(id) && (!!state().met[id] || S().fav[id]!=null || !!S().rel[id]);
  const known = () => roster.filter(met);
  const cold = id => valid(id) && state().cold[id]>today();
  const isPartner = id => eligible(id) && (S().flags.daolv===id || state().partners.includes(id));
  const stage = id => isPartner(id) ? 4 : S().rel[id]?.stage || 0;
  const pledged = id => met(id) && stage(id)>=3;
  const canTravel = id => met(id) && !cold(id) && (unlocked(S()) || (id==="ay" ? !!S().flags.ayEyeCured :
    id==="gqh" ? stage(id)>=1 : id==="ycs" ? !!S().flags.chapter2 : pledged(id)));
  const fail = message => { ui.toast(message); return false; };
  const save = () => { G.refreshHud(); G.save(); };
  const note = (who,lines,back) => { ui.closePanel(); ui.talk(who,lines,null,back || (()=>G.save())); };
  function meet(id) { if (eligible(id)) state().met[id]=1; }
  function remember(id,key) {
    if (!met(id) || !title(key) || S().memo.some(m=>m.id===id && m.key===key)) return false;
    S().memo.push({id,key,day:today()}); return true;
  }
  function lines(id,key) {
    if (!eligible(id)) return [];
    if (letterKeys.includes(key)) return [PEOPLE[id].letters[letterKeys.indexOf(key)]];
    if (extraScenes.has(key)) return extraScenes.get(key).lines(id,level);
    return owns(ACTIVITIES,key) ? scene(id,key,level) : [];
  }
  function album(select=null,back=()=>G.openMenu("人物")) {
    const acts = [];
    let body = "<p><small>旧事随卷重读，不重复结算。文字依当前尺度展现。</small></p>";
    for (const m of [...S().memo].reverse()) {
      if ((select && select!==m.id) || !eligible(m.id) || !title(m.key)) continue;
      const name = PEOPLE[m.id].n;
      body += row(name+" · "+title(m.key),"第 "+m.day+" 日",button(acts,"回看",()=>note(name,lines(m.id,m.key),()=>album(select,back))));
    }
    ui.openPanel("红尘回忆录",body+(acts.length?"":"<p>尚无题字。</p>"),[["返回",back]],null,acts);
  }
  function update() {
    const d = state(), day = today();
    if (d.day===day) return;
    d.day = day;
    for (const id of known()) {
      if (stage(id)<1 || cold(id)) continue;
      const n = d.letters[id] || 0;
      if (n>=3 || stage(id)<[1,2,3][n] || (d.lastMail || 0)+2>day) continue;
      if (remember(id,letterKeys[n])) {
        d.letters[id]=n+1; d.lastMail=day;
        ui.toast("飞鹤传书 · "+PEOPLE[id].n+"的情笺已入红尘回忆录"); G.save(); break;
      }
    }
  }
  function nearHan() {
    if (G.mapId!=="town") return false;
    const han = G.npcs.find(n=>n.id==="han" && n.a.root.visible);
    return !!han && (Math.hypot(han.x-P.x,han.z-P.z)<5 || timeOf(S().clock).night<.5);
  }
  function jealous(id) {
    const other = S().comp;
    if (!met(other) || other===id || cold(other) || !(S().fav[id]>=60) || stage(other)<1) return null;
    const days = ({专一:5,吃醋:4,好胜:3,大度:1})[PEOPLE[other].attitude] || 2;
    state().cold[other]=today()+days;
    state().rival= id; G.API.fav(other,-days*2);
    return other;
  }
  function soothe(id,method) {
    if (!met(id) || !cold(id)) return false;
    const s=S(), d=state(), other=d.rival;
    if (method==="gift") {
      if (s.coin<180) return fail("厚礼需 180 灵石");
      s.coin-=180;
    } else if (method==="both") {
      if (!met(other) || other===id) return fail("另一方尚未赴约");
      G.API.fav(other,3); addQy(s,other,2);
    } else if (method==="truth") d.mind=Math.min(100,d.mind+1);
    else if (method!=="talk") return false;
    const delta = {talk:3,gift:8,truth:4,both:5}[method];
    G.API.fav(id,delta); d.cold[id]=0; save();
    note(PEOPLE[id].n,[{
      talk:"她听你絮絮解释了半晌，把掌心里那一包焐热了的栗子推过来。“剥给我吃，便饶你这一回。”",
      gift:"她拈起礼盒里的玉钗，低头将发髻凑近。“下回该记住的，是我在等你，不是我喜欢什么。”",
      truth:"你把原委一句句说完。她松了口气：“肯说真话就好。今后你做得到的事，再许给我。”",
      both:"你请两人各坐一边，不替谁抢一句话。等壶里的茶换到第三道，终于有人笑着给对方添了一盏。"
    }[method],"冰释前嫌 · 好感 +"+delta]); return true;
  }
  function token(id) {
    if (!met(id) || cold(id) || stage(id)<2 || !(S().fav[id]>=60) || state().tokens[id]) return false;
    const s=S(), r=relOf(s,id);
    if (id==="ay" && !s.flags.ayEyeCured) return fail("先陪阿萤回乡，治好因果眼");
    if (id==="lsn" && nearHan()) return fail("韩山尚在，入夜再到后堂");
    state().tokens[id]=1; r.stage=Math.max(3,r.stage); G.API.fav(id,8); addQy(s,id,8);
    save(); note(PEOPLE[id].n,["你将随身佩玉解下。她珍而重之地接了，把一件贴身旧物放进你手中。","互赠信物 · "+PEOPLE[id].token]); return true;
  }
  function marry(id) {
    if (!pledged(id) || cold(id) || isPartner(id) || !(S().fav[id]>=90)) return false;
    if (id==="lsn" && nearHan()) return fail("韩山尚在，入夜再到后堂");
    if (id==="ay" && !S().flags.ayEyeCured) return fail("须先治好阿萤的因果眼");
    if (id==="ay" && !S().flags.daolv) return fail("请到青云镇茶摊，与阿萤当面结契");
    const s=S(); state().partners.push(id); s.flags.daolv ||= id; relOf(s,id).stage=4;
    if (id==="ay") G.grantGear(s,"b_firefly_lamp");
    save(); note(PEOPLE[id].n,["两人对坐，将心头一句誓言，各自书在同一张山河帖上。","今日结契，从今同证长生。"]); return true;
  }

  function date(id,key) {
    if (!met(id) || !owns(ACTIVITIES,key) || G.busy() || G.inDuel() || P.combat>0) return fail("先脱离战斗再赴约");
    const s=S(),d=state(), a=ACTIVITIES[key], mark=id+":"+key;
    if (cold(id)) return fail("她还在生气，先解开误会");
    if (stage(id)<a.stage) return fail("需情缘 · "+STAGES[a.stage]);
    if (d.dates[mark]===today()) return fail("今日已赴过这场约");
    if (id==="lsn" && nearHan()) {
      note("柳三娘",["三娘拨响算盘珠，眼神往后院一扫。“那口剑还靠在门边呢。要查账，等打烊了再来。”"]); return false;
    }
    d.dates[mark]=today();
    const words=lines(id,key).slice(), other=jealous(id);
    if (id==="lsn" && G.mapId==="town") words.unshift("后院磨剑声停了。账房那扇小窗里，三娘把灯芯挑短了半寸，留着一线暖黄。");
    G.API.fav(id,4+a.stage); addQy(s,id,3+a.stage);
    const first=remember(id,key), xp=Math.ceil((REALMS[s.realm].need||100)*(.01+a.stage*.005));
    P.hp=P.maxHp; P.mp=P.maxMp; G.gainXp(xp,true);
    const gain = key==="sword" || key==="rub" ? "暴击 +0.1%" : key==="bath" || key==="night" ? "修炼 +0.3%" : "道心 +1";
    if (first) {
      if (gain.startsWith("暴击")) s.bonusCrit=(s.bonusCrit||0)+.001;
      else if (gain.startsWith("修炼")) d.cult=Math.min(.12,d.cult+.003);
      else d.mind=Math.min(100,d.mind+1);
    }
    words.push("气血灵力尽复 · 修为 +"+xp+(first ? " · "+gain+" · 已入回忆录" : ""));
    if (other) words.push(PEOPLE[other].n+"："+PEOPLE[other].jealous,"心生芥蒂 · 可在人物页调解");
    save(); note(PEOPLE[id].n,words); return true;
  }
  function detail(id) {
    if (!met(id)) return;
    const d=state(), person=info(id), acts=[], r=relOf(S(),id), add=(n,fn,off)=>button(acts,n,fn,off);
    const portrait=portraitUrl(person.look);
    let body='<div class="li">'+(portrait ? '<img width="54" height="54" style="image-rendering:pixelated" src="'+portrait+'">' : "")+
      '<div><b>'+person.n+" · "+STAGES[stage(id)]+"</b><br>好感 "+(S().fav[id]||0)+" · 情意 "+Math.floor(r.qy)+" · "+person.attitude+
      "<br><small>"+(d.tokens[id]?"信物 · "+person.token:"三次叙话、情意二十可成知己；情意四十五可倾心。")+"</small></div></div>";
    if (cold(id)) {
      body+='<p><b>冷战 · 余 '+(d.cold[id]-today())+' 日</b><br>'+person.jealous+'</p>';
      for (const [key,n] of Object.entries({talk:"耐心哄劝",gift:"厚礼 · 180 灵石",truth:"坦白心迹",both:"邀两人调解"}))
        body+=add(n,()=>soothe(id,key));
    } else {
      if (id==="lsn" && nearHan()) body+="<p>韩山在场 · 等打烊后到醉仙楼账房再续。</p>";
      if (!d.tokens[id]) body+=add("互赠信物 · 倾心 / 好感60",()=>token(id),stage(id)<2 || !(S().fav[id]>=60));
      if (!isPartner(id)) body+=add("结为道侣 · 定情 / 好感90",()=>marry(id),!pledged(id) || !(S().fav[id]>=90));
      if (G.COMP.canInvite(id) && S().comp!==id) body+=add("邀她同游",()=>{ G.COMP.invite(id); detail(id); });
      if (isPartner(id)) body+='<p><small>'+(BOND_ICONS[id] ? '<img width="22" height="22" style="vertical-align:middle;margin-right:.35em" src="'+BOND_ICONS[id]+'" alt="">' : '')+"好感满 150 同游时合击 · "+person.joint+"</small></p>";
      for (const kind of ["闲情","佳期"]) {
        body+="<p><b>"+(kind==="闲情" ? "闲情雅趣" : "良辰佳期")+"</b></p>";
        for (const [key,a] of Object.entries(ACTIVITIES)) if (a.kind===kind) {
          const done=d.dates[id+":"+key]===today();
          body+=row(a.n,STAGES[a.stage]+" · 气血灵力尽复",add(done?"已赴约":"相邀",()=>date(id,key),done || stage(id)<a.stage));
        }
      }
    }
    ui.openPanel("红颜详情 · "+person.n,body,[["回忆",()=>album(id,()=>detail(id))],["返回人物",()=>G.openMenu("人物")],["离开",()=>ui.closePanel()]],null,acts);
  }
  function menu(name,acts) {
    if (name==="设置") return '<p><b>情趣尺度</b> · 当前与回忆同步</p><div style="display:flex;gap:.35em;flex-wrap:wrap">'+
      names.map((n,i)=>button(acts,n,()=>{setLevel(i); G.openMenu(name);},false,i===level)).join("")+"</div>";
    if (name!=="人物") return "";
    let html=row("红尘卷","道心 "+state().mind+" · 修炼加成 "+(state().cult*100).toFixed(1)+"%",button(acts,"回忆录",()=>album()));
    for (const id of known()) html+=row(PEOPLE[id].n,STAGES[stage(id)]+(cold(id)?" · 冷战":"")+" · 好感 "+(S().fav[id]||0),button(acts,"红颜详情",()=>detail(id)));
    return html;
  }
  function talkOps(n) {
    const id=n.d.relId||n.id;
    if (!eligible(id)) return [];
    meet(id);
    return [["红尘 · "+(id==="lsn" && !nearHan() ? "账房私会" : "红颜详情"),()=>{G.endTalk();detail(id);}]];
  }
  return { nearHan,info,meet,met,cold,pledged,isPartner,canTravel,roster:known,catalog:()=>roster.filter(valid),remember,album,detail,lines,menu,talkOps,
    level:()=>level,setLevel,date,soothe,jealous,token,marry,update };
}
function row(title,desc,action) {
  return '<div class="li"><div><b>'+title+'</b><br><small>'+desc+'</small></div>'+action+'</div>';
}
function button(acts,label,fn,disabled=false,on=false) {
  const k=acts.push(fn)-1;
  return '<button class="op'+(on?" on":"")+(disabled?" dis":"")+'" data-i="'+k+'"'+(disabled?" disabled":"")+'>'+label+'</button>';
}
