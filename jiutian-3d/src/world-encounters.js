import { fate } from "./ziwei-bonus.js";
// 行路事件按距离掷签，不按帧数掷签。只把已选结果和因果期限记入存档。
import { bagCount, bagAdd } from "./items.js";
import { REALMS } from "./data.js";
import { resolveMove, groundH } from "./world.js";
import { record, clamp, owns } from "./runtime.js";
import { createEncounterDates } from "./encounter-dates.js";

const freq = ["关闭","偶尔","常有"];
const setting = "jt3d.encounters.";
const pick = map => {
  try { const value=localStorage.getItem(setting+map); if (value!==null) return Math.trunc(clamp(Number(value),0,2)); } catch {}
  return 1;
};
// 选项：名称、即时所得、延后回响、代价。伤害不会直接杀死玩家。
const cases = {
  cave:["古修石扉","门上刻着三枚相衔的月相。月缺之处，有细风自石后吹来。",
    ["逆行月相，留出缺口",{iceiron:2,xp:4},"cave"],["以力破门",{copper:3,hurt:15},"beast"]],
  hermit:["残剑求医","一个断剑散修靠在树下，指间捏着半张写满家书的纸，血从衣角滴到鞋尖。",
    ["赠回春丹一枚",{renown:5},"thanks",{pot:1}],["夺走行囊",{coin:180,evil:5},"revenge"]],
  star:["天外坠火","白昼忽如黄昏，远处一声巨响，碎石裹着青焰破土而出。",
    ["追迹 · 二十五秒内拾取",{meteor:1}],["原地观星",{xp:5},"insight"]],
  mirror:["心魔问心","镜里的人有你的面孔。他问：“若再来一次，你还会为无名之人折返么？”",
    ["会，哪怕误了仙期",{mind:2},"insight"],["大道只容一人",{evil:2,xp:8},"shadow"]],
  dice:["云游奇人","云游道人拿出黑白两枚石胎，白的晶莹，黑的沉得像铅。开一枚要六十灵石。",
    ["开黑石",{gamble:1},null,{coin:60}],["开白石",{gamble:2},null,{coin:60}],["以茶代赌",{wine:1},"tea"]],
  cub:["绳套里的幼兽","小兽咬住绳套，见你走近，连叫也不敢叫。林中有一双眼睛紧盯着你。",
    ["割绳敷药",{renown:4},"fox",{herb:1}],["循迹赶走猎人",{mind:1},"beast"]],
  ferry:["无篙渡船","破木舟打着转，船底却传来孩子的歌声。老船工两手空空，等一个愿撑船的人。",
    ["御气推舟",{renown:3},"chart"],["修船底漏缝",{coin:60},"thanks",{iron:1}]],
  kiln:["弃炉余烬","荒炉烧了三天，丹火未灭。一张便签嘱后来人切勿揭盖。",
    ["补一味青灵草",{jiling:1},"pill",{herb:1}],["抢先开炉",{peiyuan:1,hurt:18},"shadow"]],
  sword:["无名剑冢","半柄断剑孤零零插在乱石下。剑柄上系着一条被雨泡褪色的红绳。",
    ["祭一杯薄酒",{mind:1},"sword",{wine:1}],["葬剑立碑",{renown:3},"insight"]],
  music:["松涛遗曲","一根断弦缠在松枝上，每逢风过，便奏到同一句停下。",
    ["借剑鸣续下阕",{xp:4},"music"],["把曲谱抄给过路人",{renown:3},"tea"]],
  shrine:["小庙孤灯","山神庙只剩半面墙。泥塑脚下，一户人家托付着最后一盏灯。",
    ["捐资修庙",{renown:7},"shrine",{coin:80}],["守灯到风停",{mind:1},"thanks"]],
  well:["倒悬古井","井底映出另一个季节的天空，雪片正一枚枚向上飘。",
    ["封住寒气",{coldflower:1},"chart"],["捞井中月",{iceiron:1,hurt:8},"shadow"]],
  caravan:["走散的驼队","领队摊开一张破图，手指在同一处山口绕了三圈。",
    ["送他们过山",{coin:75},"caravan"],["出让一枚聚灵丹",{renown:5},"pill",{jiling:1}]],
  lantern:["七盏引魂灯","灯下影子比过路人多一个。最后那道影子正学着你的动作拔剑。",
    ["以阵封影",{xp:3},"shadow"],["读出无主木牌上的名字",{mind:1},"shrine"]],
  field:["荒田守种人","老农守着一畦干土。他说根还活着，想借你一场小雨。",
    ["引泉灌田",{herb:2},"field"],["留下赤阳草种",{renown:5},"field",{redherb:1}]],
  oath:["失信的镖客","风雪里有人留下封口完好的镖匣。封条背面写着收件人的小名。",
    ["按址送还",{renown:6},"caravan"],["拆封据为己有",{coin:240,evil:7},"revenge"]]
};
const aftermath = {
  cave:["古修遗札上的阵纹遇月显形，夹层滚出一块陨铁。",{star_iron:1}],
  thanks:["一柄小剑追上你，剑上拴着当日故人的谢礼。",{pojing:1,coin:100}],
  revenge:["那只行囊的主人循着气息追来。","scout_blood"],
  beast:["一头凶兽循着足迹追到了此处。","wolf"],
  insight:["入定间一道灵光贯穿经脉，你终于想通当日的问题。",{xp:7,mind:1}],
  shadow:["镜里那张熟悉的脸走出影子，拦在路中央。","black_thug"],
  fox:["获救的幼狐循着你的气味追来，嘴里还衔着一株小草。",{fox:1,redherb:2}],
  tea:["老友托茶摊掌柜留下一包暖身的药。",{pot:3}],
  chart:["按照渡口留下的刻度，你在石壁下找到一块寒铁。",{iceiron:2}],
  pill:["丹师遣纸鹤送来新丹，随信附上火候心得。",{peiyuan:2,xp:2}],
  sword:["梦中有人为你演剑，只一招，醒来却记得分明。",{xp:6,mind:1}],
  music:["隔山有人笛声相和。曲终，百脉皆畅。",{heal:1,xp:6}],
  shrine:["香客添了新瓦，庙祝特留一枚朱砂护符。",{shield:1,pot:1}],
  caravan:["驼铃又响，商队将上次的脚钱如数送来。",{coin:240}],
  field:["秋收的第一篓灵药，被老农亲手交到你怀里。",{herb:4,coldflower:2}]
};
const keys=Object.keys(cases);
export function migrateEncounters(s) {
  const e=record(s.encounters) ? s.encounters : {};
  e.pending=(Array.isArray(e.pending)?e.pending:[]).filter(v=>record(v)&&owns(aftermath,v.key)&&Number.isFinite(v.due)).slice(0,24);
  e.last=record(e.last)?e.last:{};
  e.evil=clamp(e.evil,0,10000);
  e.pity=clamp(e.pity,0,10);
  if (!record(e.star) || !Number.isFinite(e.star.x+e.star.z+e.star.until) || e.star.until<=s.clock || e.star.until>s.clock+26) delete e.star;
  if (!["scout_blood","black_thug","wolf"].includes(e.pursuer)) delete e.pursuer;
  s.encounters=e;
}

export function createWorldEncounters(G) {
  const {P,ui,today}=G, dates=createEncounterDates(G), rates={story:pick("story"),love:pick("love")};
  const current=()=>G.S.encounters;
  let timer=0,steps=0,anchor,wait=12,enemy;
  function setRate(k,v) {
    if (!owns(rates,k)) return;
    rates[k]=Math.floor(clamp(v,0,2));
    try { localStorage.setItem(setting+k,String(rates[k])); } catch {}
  }
  function menu(name,acts,reopen) {
    if (name!=="设置") return "";
    let body="<p><b>御剑与行路 · 不期而遇</b></p>";
    for (const [k,n] of [["story","江湖奇遇"],["love","红颜偶遇"]]) {
      body+='<div class="row"><span>'+n+'</span><span>';
      for (const v of [2,1,0]) {
        const idx=acts.push(()=>{ setRate(k,v); reopen(); })-1;
        body+='<button class="op'+(rates[k]===v?" on":"")+'" data-i="'+idx+'">'+freq[v]+'</button>';
      }
      body+="</span></div>";
    }
    return body+"<p><small>煞气 "+current().evil+" · 待结因果 "+current().pending.length+" · 关闭后因果暂缓。</small></p>";
  }
  const active=f=>!f.dead && !f.removed && (f.state==="wind" || f.state==="chase" || f.state==="strike");
  function safe() {
    return G.isPlay() && !G.busy() && !ui.dlgOpen && !ui.panelOpen && !G.inDuel() && !G.DG.active() &&
      !P.combat && !P.medT && !P.dashT && P.atkI<0 && !P.castT && !P.hurtT && G.mapId!=="abode" &&
      !G.C3.defending() && !G.C4.defending() && !G.C5?.engaged() &&
      !G.foes.some(f=>active(f) || !!f.event && !f.dead && !f.removed);
  }
  function payout(data) {
    const s=G.S, e=current(), items={};
    for (const [key,n] of Object.entries(data)) switch(key) {
      case "evil": e.evil+=n; break;
      case "mind": s.dust.mind=Math.min(100,s.dust.mind+n); break;
      case "renown": s.renown+=n; break;
      case "xp": G.gainXp(Math.ceil((REALMS[s.realm].need||100)*n/100),true); break;
      case "coin": s.coin+=n; break;
      case "heal": P.hp=P.maxHp; P.mp=P.maxMp; break;
      case "shield": P.shield=Math.min(P.maxHp,P.shield+P.maxHp*.35); P.shieldT=25; break;
      case "hurt": P.hp=Math.max(1,P.hp-P.maxHp*n/100); break;
      case "gamble": {
        const win=Math.random()<(n===1 ? .32 : .7)+(fate(G.S).lu?.1:0);
        items[win?(n===1?"star_iron":"iceiron"):"iron"]=1; e.pity+=win?0:1;
        if (e.pity>=3) { items.star_iron=1;e.pity=0; }
        break;
      }
      case "fox":
        if (!s.pets.some(p=>p.sp==="fox")) { s.pets.push({sp:"fox",lv:1,exp:0,stage:0});ui.toast("灵狐入队"); }
        else items.core2=2;
        break;
      case "meteor": {
        const t={x:P.x,z:P.z};
        for (let i=0;i<10;i++) resolveMove(t,t.x+.36*Math.sin(P.face),t.z+.36*Math.cos(P.face),.3);
        e.star={...t,map:G.mapId,until:s.clock+25};
        G.fx.thunderStrike(t.x,groundH(t.x,t.z),t.z,1.3); ui.toast("星陨铁 · 25 秒内循星光拾取");break;
      }
      default: items[key]=n;
    }
    if (Object.keys(items).length) G.API.give({bag:items});
    G.refreshHud(); G.save();
  }

  function later(key) {
    if (!key) return;
    current().pending.push({key,due:today()+(key==="thanks"?3:2)});
  }
  function choose(key,index) {
    if (!owns(cases,key)) return false;
    const choice=cases[key][index+2], s=G.S;
    if (!choice || !safe() || current().last[key]===today()) return false;
    const [,gain,delayed,cost={}]=choice;
    if (Object.entries(cost).some(([id,n])=>(id==="coin"?s.coin:bagCount(s,id))<n)) {
      ui.toast("行囊所缺，未扣费用");return false;
    }
    for (const [id,n] of Object.entries(cost)) if (id==="coin") s.coin-=n; else bagAdd(s,id,-n);
    current().last[key]=today();
    later(delayed); payout(gain); G.sfx.quest();
    const labels={mind:"道心",coin:"灵石",xp:"修为%",renown:"声望",evil:"煞气",hurt:"耗血%"};
    const text=Object.entries(gain).filter(([k])=>labels[k]).map(([k,n])=>labels[k]+" "+n).join(" · ");
    if (text) ui.toast(text);
    return true;
  }
  function open(key) {
    if (!safe() || !rates.story || !owns(cases,key) || current().last[key]===today() || current().star) return false;
    const [title,line,...choices]=cases[key], s=G.S;
    const ops=choices.map(([n],i)=>[n,()=>{if(G.S===s) choose(key,i);}]);
    ui.talk("奇遇 · "+title,[line],[...ops,["继续赶路",null]]);
    return true;
  }
  function settle() {
    if (!rates.story || !safe()) return false;
    const e=current();
    if (e.pursuer && !enemy) {
      if (P.fly) return false;
      const pos={x:P.x,z:P.z};
      for (let i=0;i<9;i++) resolveMove(pos,pos.x+.4,pos.z-.25,.4);
      const f=enemy=G.spawnFoe(-1,[e.pursuer,pos.x,pos.z]);
      f.d={...f.d,n:"寻仇客 · "+f.d.n,elite:1,atk:Math.max(10,Math.round(P.maxHp*.09)),xp:20,drop:[],coin:[20,30]};
      f.hp=f.mhp=Math.max(90,P.atk*9); f.event="we:chase"; f.state="chase"; f.cd=.8; P.combat=4;
      ui.zone("旧债上门",f.d.n);return true;
    }
    const i=e.pending.findIndex(v=>v.due<=today());
    if (i<0 || e.pursuer) return false;
    const [line,value]=aftermath[e.pending[i].key];
    if (typeof value==="string" && P.fly) return false;
    e.pending.splice(i,1);
    if (typeof value==="string") { e.pursuer=value; G.save(); return settle(); }
    payout(value); ui.talk("江湖回响",[line]); return true;
  }
  function onKill(f) {
    if (enemy!==f) return;
    enemy=null; delete current().pursuer; G.S.renown+=2;
  }
  function spots() {
    const target=current().star;
    if (!target || target.map!==G.mapId || target.until<=G.S.clock) return [];
    return [{...target,r:1.75,text:"拾取星陨铁 · "+Math.ceil(target.until-G.S.clock)+"秒",fn:()=>{
      if (target!==current().star || target.until<=G.S.clock || target.map!==G.mapId) return;
      delete current().star; payout({star_iron:1});
    }}];
  }
  function reset() { timer=steps=0; wait=12; anchor=enemy=null; }
  function update(dt) {
    timer-=dt; wait-=dt;
    if (timer>0) return;
    timer=.28;
    const s=G.S,e=current(), target=e.star;
    if (target && target.until<=s.clock) { delete e.star;ui.toast("陨火已熄"); }
    else if (target?.map===G.mapId) G.fx.sparkle(target.x,groundH(target.x,target.z)+.55,target.z,0xffd95c,6);
    const dx=anchor?Math.hypot(P.x-anchor.x,P.z-anchor.z):0;
    anchor={x:P.x,z:P.z};
    if (!safe() || (!rates.story && !rates.love) || P.dead || !s.realm || s.time<20) return;
    if (wait<=0 && settle()) {wait=8;return;}
    if (dx>.02 && dx<7) steps+=dx;
    if (wait>0 || target || steps<35) return;
    steps=0; wait=15;
    const can = id => rates[id] && e.last[id]!==today() && Math.random()<(rates[id]===2 ? .75 : .25)*(id==="love"?(fate(G.S).love?1.2:1):(fate(G.S).travel?1.25:1));
    if (can("love") && dates.tryOpen()) e.last.love=today();
    else if (can("story")) {
      const pool=keys.filter(k=>!(e.last[k]>today()-6));
      if (pool.length && open(pool[Math.floor(Math.random()*pool.length)])) e.last.story=today();
    }
  }
  return {dates,open,choose,keys,rates,setRate,safe,settle,menu,onKill,spots,reset,update};
}
