// 云顶洞府：只把种植、住客和每日结算写进存档，实体与面板一律跟随当前地图和当前角色。
import { fate } from "./ziwei-bonus.js";
import { homeAccess as open } from "./dev-rules.js";
import { DAY_LEN, timeOf } from "./daytime.js";
import { BEDS, SEATS, TOWN_GATE, homeSeal } from "./map-abode.js";
import { ITEMS, bagAdd, bagCount, itemIcon, alcLevel } from "./items.js";
import { EQUIP } from "./equip.js";
import { REALMS } from "./data.js";
import { SPECIES } from "./pets.js";
import { makePetModel } from "./pet-models.js";
import { makeHumanoid, animateHumanoid } from "./actors.js";
import { disposeTree } from "./gfx.js";
import { record, clamp, finite, owns } from "./runtime.js";

const VEINS = ["","一阶清风洞","二阶听泉居","三阶栖霞府","四阶凌霄宫","五阶九天仙府"];
const COST = [0,180,460,960,1680];
const PERIOD = DAY_LEN/12;
const CROPS = {
  herb:           { hours:3,  cost:4,  yield:3, vein:1, tint:0xaefa88 },
  redherb:        { hours:6,  cost:12, yield:3, vein:1, tint:0xfc774d },
  coldflower:     { hours:12, cost:28, yield:2, vein:2, tint:0x8addff },
  millennium_zhi: { hours:24, cost:90, yield:1, vein:3, tint:0xffbd48 }
};
const TEA = {
  gqh:"我晒的青梅还酸，往盏里添了两朵糖桂花。你尝尝，比上回好些没有？",
  ycs:"山风吹凉了第一盏。这盏是重烹的。……我也没有等很久。",
  ay:"签上说有客来，我偏只摆两副杯筷。瞧，天机阁也有算错的时候，你怎么能算客人？",
  lsn:"客官，一盏茶，十块灵石。……笑什么？回家这么迟，罚你替我收一晚账。",
  jsh:"手给我。别躲，试个脉而已。还好，这盏只搁了陈皮，没搁黄连。",
  jxm:"剑搁门后。别忙着比划，我把上次输你那一招画在茶纸上了。",
  zfy:"摘了银面，你还认得我么？过来，替我尝尝正道的茶，到底比魔渊甜多少。"
};
const integer = (v,max) => Math.floor(clamp(v,0,max));
const length = (id,level) => Math.round(CROPS[id].hours*PERIOD*(1-(level-1)*.1));
const empty = level => ({ level });
const speed = h => .35 + .25*(h.level-1);
const pct = rate => Math.round(rate*100)+"%";
const rack = S => [...new Set(S.gear.filter(id => EQUIP[id]?.special || id === "w_ruyi"))];

// 迁移时从药种、田阶和种植时刻推算成熟时间，拒绝伪造的产量与未来的时戳。
export function migrateAbode(S) {
  const a = record(S.abode) ? S.abode : {};
  const clock = finite(S.clock), day = timeOf(clock).day, level = integer(a.level,5) || 1;
  const fields = BEDS.map((_,i)=>{
    const raw = a.fields?.[i];
    const lv = Math.max(i<4 ? 1 : 0, integer(raw?.level,Math.min(level,3)));
    if (!lv || !owns(CROPS,raw?.crop) || CROPS[raw.crop].vein>level || !Number.isFinite(raw.start)) return empty(lv);
    const start = clamp(raw.start,0,clock), span = length(raw.crop,lv);
    return { level:lv, crop:raw.crop, start, wet:raw.wet===true, pest:raw.pest===true,
      watched:clamp(raw.watched,0,Math.min(span,clock-start)) };
  });
  const guard = S.pets?.find((p,i)=>p.sp===a.guard && S.petOn!==i)?.sp || null;
  const residents = Array.isArray(a.residents) ? [...new Set(a.residents.filter(id=>owns(TEA,id)))] : [];
  if(S.map==="abode" && !open(S)) Object.assign(S,{map:"town",x:0,z:2.5});
  return S.abode = {level,fields,residents,guard, last:clamp(finite(a.last,clock),0,clock),
    tea:integer(a.tea,day), dual:integer(a.dual,day), drawn:integer(a.drawn,day), water:integer(a.water,12)};
}

export function createAbode(G) {
  const { P, ui } = G;
  const here = () => G.mapId==="abode";
  const home = () => G.S.abode || migrateAbode(G.S);
  const named = id => G.RD.info(id).n;
  const bonded = id => owns(TEA,id) && G.RD.pledged(id);
  const seated = id => G.S.comp!==id && !G.WAR?.deployed(id);
  const warm = id => bonded(id) && !G.RD.cold(id);
  const today = () => timeOf(G.S.clock).day;
  let current, section=0, chosen=0, lastMap, label, next=0;
  const blocked = () => G.busy() || G.inDuel() || P.combat>0 || G.DG.active() || G.C3?.defending() ||
    G.C4?.defending() || G.C5?.defending?.() || ui.dlgOpen;
  function stats() {
    if (!open(G.S)) return {hp:0,atk:0,cult:0};
    const n=rack(G.S).length, h=home();
    return {hp:12*n,atk:2*n,cult:here() ? speed(h)+(h.dual===today() ? .25 : 0) : 0};
  }
  function plot(f) {
    if (!f.crop) return {progress:0};
    const span=length(f.crop,f.level), remaining=Math.max(0, f.start + span*(f.wet ? .75 : 1)-G.S.clock);
    const guard=f.watched>=span*.5, pests=f.pest && !guard;
    return { remaining, progress:clamp(1-remaining/span,0,1), ready:!remaining, guard, pests,
      count:Math.max(1,Math.round((CROPS[f.crop].yield+f.level-1+(guard?1:pests?-1:0))*fate(G.S).regen)) };
  }
  // 看护累计真实在岗时间。成熟之后才调来的灵兽不补算，不因切图、读档或开关菜单重掷虫害。
  function grow() {
    const s=G.S, h=home();
    const pet=s.pets.find((p,i)=>p.sp===h.guard && s.petOn!==i);
    if (!pet) h.guard=null;
    if (h.guard && h.last<s.clock) for(const f of h.fields) {
      if(!f.crop) continue;
      const end=f.start+length(f.crop,f.level)*(f.wet ? .75 : 1);
      f.watched+=Math.max(0,Math.min(s.clock,end)-Math.max(f.start,h.last));
    }
    h.last=s.clock;
    if(h.drawn<today()) { h.drawn=today(); h.water=2+h.level; }
    return pet;
  }
  function sync() {
    if (!G.S) return;
    if (current!==G.S) { current=G.S; section=chosen=next=0; lastMap=null; }
    const h=home();
    if (G.mapId!=="town" || !open(G.S)) {
      if (label) ui.removeLabel(label);
      label=null;
      if(G.W.homeSeal) G.W.homeSeal.visible=false;
    } else {
      const {x,z}=TOWN_GATE;
      G.W.homeSeal ||= homeSeal(G.W,x,z,1.15,0x6ee5f8);
      G.W.homeSeal.visible=true;
      label ||= ui.label("sign","归云阵 · 洞府",{x,y:1.5,z});
    }
    if (!open(G.S)) return;
    const pet=grow();
    h.residents=h.residents.filter(bonded);
    if(here()) paint(h,pet);
  }
  function paint(h,pet) {
    const w=G.W;
    h.fields.forEach((f,i)=>{
      const bed=w.beds[i], {soil,plant,halo}=bed, p=plot(f);
      soil.visible=!!f.level; plant.visible=!!f.crop; halo.visible=!!p.ready;
      if(bed.setStage) bed.setStage(f.crop,p.progress,f.wet);
    });
    const list=rack(G.S), rStage=Math.max(1,Math.min(6,Math.trunc(G.S.ruyi)||1));
    w.blades.forEach((m,i)=>{
      m.visible=i<list.length;
      if(m.visible && m.userData?.setWeapon) m.userData.setWeapon(list[i],rStage);
    });
    const tag=pet ? pet.sp+pet.stage : "";
    if (w.petTag!==tag) {
      disposeTree(w.guard?.root); w.petTag=tag;
      w.guard=pet ? makePetModel(pet.sp,pet.stage) : null;
      if(w.guard) { w.group.add(w.guard.root); w.guard.root.position.set(-4.6,0,1.4); }
    }
    // 同游者在院内跟随主角，不重复生成第二个化身。
    w.guests ||= new Map();
    for(const [id,a] of w.guests) if(!h.residents.includes(id) || !seated(id)) {
      disposeTree(a.root); w.guests.delete(id);
    }
    h.residents.forEach((id,i)=>{
      if(!seated(id)) return;
      if(!w.guests.has(id)) {
        const info=G.RD.info(id), a=makeHumanoid(info.look,info.over);
        w.group.add(a.root); w.guests.set(id,a);
      }
      const [x,z]=SEATS[i], a=w.guests.get(id);
      a.root.position.set(x,0,z); a.root.rotation.y=Math.atan2(-x,-z);
    });
  }
  function tea() {
    const h=home(), day=today(), guests=h.residents.filter(warm);
    if(!here() || !guests.length || h.tea===day || blocked() || ui.panelOpen || P.medT>0) return;
    const id=guests[(day-1)%guests.length];
    h.tea=day;
    G.API.heal(); G.API.fav(id,2); G.save();
    ui.talk(named(id),[TEA[id],"（迎门奉茶 · 气血与灵力回满，好感 +2。进静室可相邀双修吐纳，或叙一场枕边夜话。）"],null,()=>G.save());
  }
  function update(dt) {
    if (!open(G.S)) return;
    if (lastMap!==G.W || current!==G.S) { sync(); lastMap=G.W; next=0; }
    if (here()) {
      G.W.guard?.animate(dt,{speed:0});
      for(const a of G.W.guests.values()) animateHumanoid(a,dt,{speed:0});
    }
    next-=dt;
    if(next>0) return;
    next=.5;
    const pet=grow();
    if(here()) { paint(home(),pet); tea(); }
    // 面板打开时世界时辰仍在流逝，倒计时和可收获按钮随之刷新。
    if(ui.panelOpen && ui.panel.querySelector("[data-abode]") && section===1) {
      const root=ui.panel.querySelector("[data-abode]");
      for(const line of root.querySelectorAll("[data-bed]")) {
        const i=Number(line.dataset.bed), f=home().fields[i], p=plot(f);
        if(!f?.crop) continue;
        if(p.ready && line.dataset.done!=="1") return G.openMenu("洞府");
        line.textContent=detail(f);
      }
    }
  }
  function spend(n) {
    if(G.DEV?.isFree()) return true;
    if(G.S.coin<n) { ui.toast("灵石不足"); return false; }
    G.S.coin-=n; return true;
  }
  function finish(msg) {
    G.checkQuests(); G.refreshHud(); G.save();
    if(msg) ui.toast(msg);
    return true;
  }
  function enter() {
    if(!open(G.S)) return ui.toast("筑基后方可开辟洞府");
    if(blocked()) return ui.toast("脱战并离开秘境、守阵后方可传送");
    ui.closePanel(); G.sfx.fly();
    return here() ? G.travel("town",TOWN_GATE) : G.travel("abode");
  }
  function upgrade() {
    const h=home();
    if(h.level>=5 || !spend(COST[h.level])) return;
    h.level++; h.water++; G.sfx.level();
    return finish("灵脉升阶 · "+VEINS[h.level]);
  }
  function till(i) {
    const h=home(), f=h.fields[i];
    if(f.crop || f.level>=(G.DEV?.isFree()?3:Math.min(3,h.level)) || !spend(f.level ? 65*f.level : 50)) return;
    f.level++; h.level=Math.max(h.level,f.level); G.sfx.pickup(); return finish("翻土培田 · 产量提高");
  }
  function plant(i,id) {
    const h=home(), f=h.fields[i], c=CROPS[id];
    if(!f.level || f.crop || (!G.DEV?.isFree() && h.level<c.vein) || !spend(c.cost)) return;
    h.level=Math.max(h.level,c.vein);
    Object.assign(f,{crop:id,start:G.S.clock,pest:Math.random()<.3,wet:false,watched:0});
    G.sfx.pickup(); return finish(ITEMS[id].n+"已播下");
  }
  function water(i) {
    const h=home(),f=h.fields[i];
    if(!f.crop || plot(f).ready || f.wet || (!G.DEV?.isFree() && h.water<1)) return;
    if(!G.DEV?.isFree()) h.water--;
    f.wet=true; G.sfx.heal(); return finish("云露润根 · 生长期缩短四分之一");
  }
  function harvest(i) {
    const h=home(), f=h.fields[i], p=plot(f);
    if(!p.ready) return;
    h.fields[i]=empty(f.level);
    bagAdd(G.S,f.crop,p.count); G.sfx.pickup();
    if(here()) G.fx.leaves(BEDS[i][0],.42,BEDS[i][1]);
    return finish(ITEMS[f.crop].n+" ×"+p.count+(p.guard?" · 看护丰收":p.pests?" · 虫蚀":""));
  }
  function guard(sp) {
    const s=G.S, h=home(), i=s.pets.findIndex(p=>p.sp===sp);
    if(i<0) return;
    if(s.petOn===i) {s.petOn=-1; G.PETS.despawn(); G.onPetChange();}
    h.guard=h.guard===sp ? null : sp;
    return finish(h.guard ? SPECIES[sp].n+"开始守田" : "灵兽歇息去了");
  }
  function invite(id) {
    const h=home();
    if(!warm(id) || h.residents.includes(id)) return;
    h.residents.push(id); G.sfx.quest();
    return finish(named(id)+"携来行囊，住进了红袖静室");
  }
  function dual(id) {
    const h=home();
    if(!here() || !warm(id) || !h.residents.includes(id) || h.dual===today()) return;
    h.dual=today(); G.API.fav(id,3);
    const xp=Math.floor((REALMS[G.S.realm].need || 1000)*.06);
    G.gainXp(xp); G.sfx.cast(); finish();
    ui.closePanel(); ui.talk(named(id),["别急着追那一口气。听，竹叶落在檐瓦上，你我一吸一吐，恰好是同一声。","（两道灵息沿掌心流转，周天澄明。修为 +"+xp+"，好感 +3，今日洞府闭关倍率再加 0.25。）"],null,()=>G.save());
  }
  function refine() {
    const s=G.S;
    if(!G.DEV?.isFree()) {
      if(bagCount(s,"coldflower")<2 || alcLevel(s)<1) return;
      bagAdd(s,"coldflower",-2);
    }
    bagAdd(s,"peiyuan",1); s.alc+=6;
    G.sfx.level(); G.fx.alchemySuccess(P.x,P.y,P.z); return finish("寒露凝丹 · 培元丹 +1");
  }
  function detail(f) {
    const p=plot(f);
    if(p.ready) return "成熟 ×"+p.count+(p.guard ? " · 守田丰收" : p.pests ? " · 虫蚀" : "");
    return pct(p.progress)+" · 余"+(Math.ceil(p.remaining/PERIOD*10)/10)+"时辰"+(f.wet?" · 已浇":"")+(p.guard?" · 看护足":"");
  }
  function show(index,i=0) {
    chosen=i; section=index; G.openMenu("洞府");
    const body=ui.panel.querySelector(".body"); if(body) body.scrollTop=0;
  }
  function page(reopen) {
    const s=G.S, acts=[], free=G.DEV?.isFree();
    if(!open(s)) return {body:"<p>筑基初期即可开辟云顶洞府，经青云镇南门内西侧归云阵或本页归山。</p>",acts};
    sync();
    const h=home(), n=rack(s), bonus=stats();
    function btn(text,fn,lock=false,active=false) {
      const k=acts.push(()=>{
        if(lock || G.S!==s || s.abode!==h || !open(s)) return;
        if(blocked()) return ui.toast("请先脱战、离开秘境或完成守阵");
        grow();
        const result=fn();
        if(result===true) reopen();
        else return result;
      })-1;
      return `<button class="op${lock?" dis":active?" on":""}" data-i="${k}">${text}</button>`;
    }
    const row=(title,info,buttons,icon="")=>`<div class="li">${icon}<div><b>${title}</b><br><small>${info}</small></div>${buttons}</div>`;
    let body=`<div data-abode>${free?"<p>调试免耗 · 灵脉、灵田、播种、浇灌与凝丹均免费</p>":""}<div class="li"><div><b>${VEINS[h.level]}</b><br><small>灵石 ${s.coin} · 云露 ${h.water} · 第 ${today()} 日</small></div>${btn(here()?"返回青云":"归府",enter)}</div>`;
    const tabs=["阵心","灵田","丹器","红袖"];
    body+='<div class="tabs">'+tabs.map((t,i)=>btn(t,()=>show(i),false,section===i)).join("")+"</div>";
    if(section===0) {
      const amount=1+speed(h)+(h.dual===today() ? .25 : 0);
      body+=row("聚灵阵心 · 闭关 ×"+amount.toFixed(2),h.level===5?"已至五阶":`下阶 ${VEINS[h.level+1]} · ${COST[h.level]} 灵石`,
        btn(h.level===5?"圆满":"升阶",upgrade,h.level===5));
      body+=`<p><small>${here()?"走到庭院中央阵眼，交互打坐，可加速时辰。":"青云镇南门内西侧可寻归云阵。归府后在庭院中央阵眼打坐，方享聚灵加成。"}每阶增 0.25 倍吐纳，每日多凝一瓢云露。</small></p>`;
      body+=row("神兵陈列架 · "+n.length+" 柄",`全图气血 +${bonus.hp} · 攻击 +${bonus.atk}`,btn("陈列",()=>show(2)));
      body+=row("药圃 · 可收 "+h.fields.filter(f=>plot(f).ready).length+" 畦","山外历练期间，灵田照常生长。",btn("理田",()=>show(1)));
      body+=row("红袖静室",h.residents.map(named).join("、") || "定情后可邀红颜入驻。",btn("邀约",()=>show(3)));
    }
    if(section===1) {
      body+='<p><small>每日凝露 '+(h.level+2)+' 瓢，每茬可浇一次，缩短四分之一生长期。选中一畦可播种或翻土。</small></p>';
      h.fields.forEach((f,i)=>{
        const p=plot(f), text=f.crop ? ITEMS[f.crop].n : f.level?"空田":"荒地";
        const info=f.crop ? `<span data-bed="${i}" data-done="${p.ready?1:0}">${detail(f)}</span>` : f.level ? "田阶 "+f.level+" · 额外产量 +"+(f.level-1) : "开垦需 50 灵石";
        const op=p.ready ? btn("收获",()=>harvest(i)) : f.crop ? btn("浇灌",()=>water(i),f.wet || (!free && !h.water)) :
          !f.level ? btn("开垦",()=>till(i)) : btn("选田",()=>{chosen=i;return true;},false,chosen===i);
        body+=row("第"+(i+1)+"畦 · "+text,info,op,f.crop?itemIcon(f.crop):"");
      });
      const f=h.fields[chosen];
      if(f.level && !f.crop) {
        body+=row("第"+(chosen+1)+"畦 · 田阶 "+f.level,f.level===3?"已至上品":`升田需灵脉 ${f.level+1} 阶 · ${f.level*65} 灵石`,btn("升田",()=>till(chosen),f.level>=(free?3:Math.min(3,h.level))));
        for(const [id,c] of Object.entries(CROPS)) body+=row(ITEMS[id].n,`${c.cost} 灵石 · ${length(id,f.level)/PERIOD} 时辰 · 基产 ${c.yield+f.level-1} 株`,
          btn(!free && c.vein>h.level ? "需"+c.vein+"阶":"播种",()=>plant(chosen,id),!free && c.vein>h.level),itemIcon(id));
      }
      body+='<p>灵兽看护<br><small>看护达到原生长期的一半即可防虫并增产一株。指派灵兽即撤下出战；再次出战将自动结束看护。</small></p>';
      if(!s.pets.length) body+="<p>可在青云镇找苗姑收服灵兽。</p>";
      s.pets.forEach((p,i)=>{body+=row(SPECIES[p.sp].n,h.guard===p.sp?"守田中":s.petOn===i?"出战中":"歇息中",btn(h.guard===p.sp?"撤回":"看护",()=>guard(p.sp)));});
    }
    if(section===2) {
      body+=row("随身丹器房","丹术 "+alcLevel(s)+" 级 · 已锻 "+s.frg+" 件 · 熟练 "+(s.forgeXp??s.frg*10),btn("炼丹",()=>G.PANELS.openAlchemy())+btn("锻造",()=>G.EQ.openForge()));
      body+=row("寒露凝丹","丹术一阶 · 寒灵花 "+bagCount(s,"coldflower")+"/2 · 必得培元丹一枚",
        btn("凝丹",refine,!free && (bagCount(s,"coldflower")<2 || alcLevel(s)<1)),itemIcon("coldflower"));
      body+=`<p>神兵陈列架 · 气血 +${bonus.hp} · 攻击 +${bonus.atk}<br><small>每柄传世神兵在架上留一道剑印，气血 +12、攻击 +2。佩在身上也不影响共鸣。</small></p>`;
      if(!n.length) body+="<p>剑架尚空。可寻石小锤辨认太古奇铁，或到青云镇以南寻厉坤。</p>";
      for(const id of n) body+=row(EQUIP[id].n,EQUIP[id].d,'<span class="tag">共鸣</span>');
    }
    if(section===3) {
      body+="<p><small>定情后可邀长住。每日归府奉茶一次，府中双修吐纳每日一次，枕边夜话收入红尘回忆录。冷战时请先去人物页解开误会。</small></p>";
      if(!h.residents.length) body+="<p>窗前的花瓶还是空的。</p>";
      for(const id of h.residents) {
        const lock=!here() || !warm(id);
        body+=row(named(id)+" · 常住",!warm(id)?"冷战中":!here()?"归府后可相叙":"好感 "+(s.fav[id] || 0),
          btn("辞行",()=>{ h.residents=h.residents.filter(x=>x!==id); return finish(named(id)+"收拾了行装，与你约好再会"); }));
        body+=row("双修吐纳","修为 +6% · 今日聚灵倍率 +0.25",btn(h.dual===today()?"已修":"同修",()=>dual(id),lock || h.dual===today()));
        const canRest=G.RD.isPartner(id) || s.rel[id]?.stage>=4;
        body+=row("枕边夜话",canRest?"听她讲今日的心事":"结为道侣后可叙夜话",btn("夜话",()=>{
          if(here() && h.residents.includes(id)) G.RD.date(id,"night");
        },lock || !canRest));
      }
      for(const id of G.RD.roster()) if(!h.residents.includes(id)) {
        body+=row(named(id),!bonded(id)?"尚未定情":!warm(id)?"冷战中":"可安置静室",btn("邀入驻",()=>invite(id),!warm(id)));
      }
    }
    return {body:body+"</div>",acts};
  }

  function spots() {
    if(!open(G.S)) return [];
    if(G.mapId==="town") return [{...TOWN_GATE,r:1.55,text:"归云阵 · 云顶洞府",fn:enter}];
    if(!here()) return [];
    const h=home();
    const point=(x,z,text,fn,r=1.7)=>({x,z,text,fn,r});
    const list=BEDS.map(([x,z],i)=>{
      const f=h.fields[i], ready=plot(f).ready;
      const text=ready ? "采收 · "+ITEMS[f.crop].n : f.crop ? ITEMS[f.crop].n+" · "+pct(plot(f).progress) : f.level ? "播种" : "开垦";
      return point(x,z,text,()=>ready && !blocked() ? harvest(i) : show(1,i));
    });
    list.push(point(0,-6.6,"红袖静室",()=>show(3)),point(-8,7.8,"云露灵泉 · 浇灌",()=>show(1),2.25),
      point(8,-1.35,"药鼎 · 炼丹",()=>G.PANELS.openAlchemy()),point(11,-.9,"地火 · 锻造",()=>G.EQ.openForge()),
      point(8,2.8,"神兵陈列架",()=>show(2)),point(-2.25,-4.5,"升炼灵脉",()=>show(0)));
    h.residents.forEach((id,i)=>{
      if(seated(id)) list.push(point(...SEATS[i],named(id)+" · 相叙",()=>show(3),1.4));
    });
    return list;
  }
  return {page,spots,update,sync,stats,enter};
}
