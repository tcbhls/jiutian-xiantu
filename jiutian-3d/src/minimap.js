// 灵识罗盘：北固定朝上，横轴向东、纵轴向南。地图和坐标均取当前世界，不触发其他地图建模。
import { curMap } from "./world.js";
import { QUESTS } from "./data.js";
import { TOWN_GATE, BEDS } from "./map-abode.js";
import { clamp } from "./runtime.js";

const TAU=Math.PI*2, NEAR=144, FULL=336, PAD=12, R=64, INK="#17262b";
const KEY="jt3d.compass.fold";
const palette={
  town:["#69795a","#7e8b61","#3e7086"], sect:["#51806b","#77a180","#324654"],
  sea:["#839579","#aba379","#275875"], penglai:["#578374","#72967e","#2e627d"],
  tianji:["#748a88","#a5aa99","#437388"], tiangong:["#72524b","#946654","#e66938"],
  huangsha:["#977453","#b28f60","#594a41"], abyss:["#48445e","#5c576e","#221f33"],
  moyuan:["#64383e","#945553","#351e2e"], abode:["#52876b","#83a681","#446276"]
};
// 同一份点阵用于小图、全图与图例。空心目标不覆盖目标人物，红色敌人按形状分级。
const SYMBOLS={
  main:["主线","#ffe071",["..###..",".#...#.","#.....#","#.....#","#.....#",".#...#.","..###.."]],
  side:["支线","#ffca57",["...#...","..#.#..",".#...#.","#.....#",".#...#.","..#.#..","...#..."]],
  npc:["人物","#84fd99",[".#.","###",".#."]],
  foe:["妖敌","#ff8971",["##","##"]],
  elite:["精英","#ff704c",[".##.","####","####",".##."]],
  boss:["首领","#ff4841",["#..#..#","##.#.##",".#####.",".#####.",".#####."]],
  chest:["宝箱","#ffcb4a",[".###.","#####","..#..","#####"]],
  herb:["灵草","#52ffec",["....#","#..##","##.#.",".##..","..#.."]],
  ore:["矿脉","#64e2ff",["..#..",".###.","#####",".###."]],
  portal:["阵门","#cfb2ff",[".###.","#...#","#...#","#...#","#...#"]],
  altar:["打坐","#c8f5fc",["..#..",".###.","..#..","#####"]],
  mark:["标记","#ffaff0",["#####","####.","###..","#....","#....","#...."]]
};
const style=`
#jt-radar{position:relative;pointer-events:auto;--size:clamp(80px,min(26vw,24vh),145px);isolation:isolate}
#jt-radar canvas{width:var(--size);height:var(--size);display:block;image-rendering:pixelated}
#jt-radar button{display:block;pointer-events:auto}
#jt-radar .jt-fold{position:absolute;right:0;bottom:0;width:clamp(25px,calc(var(--u)*9),36px);height:clamp(25px,calc(var(--u)*9),36px);line-height:1;color:#edcf8c}
#jt-radar.fold .jt-near{display:none}
#jt-radar.fold .jt-fold{position:static;font-size:calc(var(--u)*3.6);width:auto;height:calc(var(--u)*11);padding:0 calc(var(--u)*2.5)}
@media(max-height:520px) and (orientation:landscape){
  #jt-radar{margin-top:3px;--size:clamp(64px,min(24vh,calc(100vh - var(--st) - var(--sb) - 244px)),104px)}
  #jt-radar .jt-fold,#jt-radar.fold .jt-fold{height:28px;min-width:28px;font-size:12px}
}
@media(max-height:310px) and (orientation:landscape){
  #jt-radar{position:absolute;right:calc(100% + 8px);top:0;margin:0}
}
#panel:has(#jt-map-wide){width:min(96vw,calc(var(--u)*245))}
#jt-map-wide{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,.86fr);align-items:center;gap:calc(var(--u)*4)}
#jt-map-wide canvas{display:block;image-rendering:pixelated}
#jt-map-full{width:min(100%,58vh);margin:auto;cursor:crosshair;touch-action:manipulation;outline:var(--u) solid #514437;outline-offset:calc(var(--u)*-1)}
#jt-map-wide .jt-key{display:grid;grid-template-columns:repeat(3,1fr);gap:var(--u);padding:calc(var(--u)*2) 0}
#jt-map-wide .jt-key span{display:flex;align-items:center;gap:var(--u);font-size:calc(var(--u)*3.7)}
#jt-map-wide .jt-key canvas{height:1.55em;width:1.55em;background:#38443e}
#jt-map-wide .jt-info{color:var(--ac);padding:calc(var(--u)*1.5) 0;border-block:var(--u) dotted var(--paper2)}
#jt-map-wide .jt-ports{display:flex;flex-wrap:wrap;gap:var(--u);margin-top:var(--u)}
#jt-map-wide .op{font-size:calc(var(--u)*3.6);padding:var(--u) calc(var(--u)*2)}
@media(max-aspect-ratio:1/1){
  #jt-map-wide{grid-template-columns:1fr;gap:calc(var(--u)*2)}
  #jt-map-wide .jt-key{grid-template-columns:repeat(4,1fr)}
  #jt-map-full{width:min(100%,45vh)}
}`;
function canvas(size) {
  const c=document.createElement("canvas"); c.width=c.height=size; return c;
}
function buildSymbols() {
  const sprites={};
  for(const [key,[,color,pixels]] of Object.entries(SYMBOLS)) {
    const c=sprites[key]=canvas(11), ctx=c.getContext("2d");
    const x=(11-pixels[0].length)>>1, y=(11-pixels.length)>>1;
    for(const pad of [1,0]) {
      ctx.fillStyle=pad ? INK : color;
      pixels.forEach((line,j)=>{
        for(let i=0;i<line.length;i++) if(line[i]==="#") ctx.fillRect(x+i-pad,y+j-pad,1+pad*2,1+pad*2);
      });
    }
  }
  return sprites;
}

// 高度等值色带与不可徒步区域各采样一次；碰撞盒给出楼堂、围墙的实占轮廓。
function terrain(map) {
  const {x0,x1,z0,z1}=map.bounds, span=Math.max(x1-x0,z1-z0);
  const size=clamp(Math.round(span*2),80,192), scale=size/span, cx=(x1+x0)/2, cz=(z1+z0)/2;
  const c=canvas(size), ctx=c.getContext("2d"), [land,high,water]=palette[map.id] || palette.town;
  const px=x=>Math.round((x-cx)*scale+size/2), py=z=>Math.round((z-cz)*scale+size/2);
  ctx.fillStyle=INK; ctx.fillRect(0,0,size,size);
  for(let v=py(z0);v<py(z1);v++) for(let u=px(x0);u<px(x1);u++) {
    const x=cx+(u+.5-size/2)/scale, z=cz+(v+.5-size/2)/scale;
    if(map.blocked(x,z,false)) ctx.fillStyle=water;
    else {
      const h=map.groundH(x,z);
      ctx.fillStyle=h>.47 || (u*17+v*3)%23===0 ? high : land;
    }
    ctx.fillRect(u,v,1,1);
  }
  for(const b of map.boxes) {
    if(b.off) continue;
    const x=px(b.x0),y=py(b.z0),w=Math.max(1,px(b.x1)-x),h=Math.max(1,py(b.z1)-y);
    ctx.fillStyle="#403e34";ctx.fillRect(x,y,w,h);
    if(w>2 && h>2) { ctx.fillStyle="#aa9067";ctx.fillRect(x+1,y+1,w-2,h-2); }
  }
  ctx.fillStyle="#344b43";
  for(const b of map.circles) {
    const r=Math.max(1,Math.round(b.r*scale));
    ctx.fillRect(px(b.x)-r,py(b.z)-r,2*r,2*r);
  }
  return {c,span,cx,cz};
}
function disk(ctx,x,y,r,color,stroke=0) {
  ctx.beginPath();ctx.arc(x,y,r,0,TAU);
  if(stroke) {ctx.strokeStyle=color;ctx.lineWidth=stroke;ctx.stroke();}
  else {ctx.fillStyle=color;ctx.fill();}
}
function compass() {
  const c=canvas(NEAR), ctx=c.getContext("2d"), m=NEAR/2;
  disk(ctx,m,m,68,"#131f22",7);disk(ctx,m,m,70,"#ad8b52",2);disk(ctx,m,m,65,"#f6dc9e",1);
  for(let i=0;i<48;i++) {
    const a=i*TAU/48;
    ctx.save();ctx.translate(m,m);ctx.rotate(a);
    ctx.fillStyle=i%12===0 ? "#ed7050" : "#bc9c64";ctx.fillRect(-1,-69,2,i%4 ? 2:4);ctx.restore();
  }
  ctx.font='bold 10px "Fusion Pixel",sans-serif';ctx.textAlign="center";ctx.textBaseline="middle";
  for(const [x,y,t] of [[m,11,"北"],[m,NEAR-11,"南"],[11,m,"西"],[NEAR-11,m,"东"]]) {
    disk(ctx,x,y,7,INK);ctx.fillStyle=t==="北"?"#ff9575":"#f1d18a";ctx.fillText(t,x,y);
  }
  return c;
}

function markers(G) {
  const {S,W,mapId}=G, out=[];
  function add(k,at,n) {
    if(Number.isFinite(at?.x) && Number.isFinite(at?.z)) out.push({k,x:at.x,z:at.z,n});
  }
  const herbNames={red:"赤阳草",iron:"凡铁矿",copper:"赤铜矿",iceiron:"寒冰铁矿"};
  for(const h of G.herbs || []) if(h.g.visible) {
    const ore=["iron","copper","iceiron"].includes(h.kind);
    add(ore?"ore":"herb",h,herbNames[h.kind] || "青灵草");
  }
  for(const chest of G.chests || []) if(!chest.open && !S.chest[chest.id]) add("chest",chest,"未开宝箱");
  if(W.altar) add("altar",W.altar,"打坐 · "+curMap().zoneOf(W.altar.x,W.altar.z));
  if(mapId==="town" && S.realm>=5) add("portal",TOWN_GATE,"归云阵 · 洞府");
  if(mapId==="abode") {
    W.beds?.forEach((b,i)=>{if(b.halo.visible)add("herb",{x:BEDS[i][0],z:BEDS[i][1]},"成熟灵田");});
    W.guests?.forEach((a,id)=>add("npc",a.root.position,G.RD.info(id).n));
  }
  for(const p of W.portals || []) add("portal",p,p.text+(p.needFlag && !S.flags[p.needFlag] ? "（未通）":""));
  if(mapId==="abyss") for(const p of G.DG.spots()) add(p.text==="开启宝箱"?"chest":p.text==="与残魂交谈"?"npc":"portal",p,p.text);
  for(const n of G.npcs) if(n.a.root.visible) add("npc",n,n.d.n);
  for(const f of G.foes) if(!f.dead && !f.removed && !(f.hiddenT>0) && f.a.root.visible)
    add(f.d.boss || f.duel ? "boss" : f.d.elite ? "elite":"foe",f,f.d.n);
  for(const [id,step] of Object.entries(S.q)) {
    if(!Number.isInteger(step)) continue;
    const q=QUESTS[id],st=q?.steps?.[step];
    if(!st?.at) continue;
    const dest=st.map || "town", pos=st.at(S);
    const at=dest===mapId && pos ? {x:pos[0],z:pos[1]} : W.portals?.find(p=>p.to===dest);
    if(at) add(q.side?"side":"main",at,(q.side?"支线":"主线")+" · "+q.n);
  }
  return out;
}
function hero(ctx,x,y,face,big) {
  ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.rotate(-face);
  ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,big?16:21,1,Math.PI-1);ctx.closePath();
  ctx.fillStyle="rgba(255,253,220,.48)";ctx.fill();
  ctx.beginPath();ctx.moveTo(0,8);ctx.lineTo(-4,-4);ctx.lineTo(0,-2);ctx.lineTo(4,-4);ctx.closePath();
  ctx.lineWidth=2;ctx.strokeStyle=INK;ctx.stroke();ctx.fillStyle="#fffce9";ctx.fill();ctx.restore();
}

export function createMinimap(G) {
  const {ui,P}=G, host=document.createElement("div"), sheet=document.createElement("style");
  sheet.textContent=style;document.head.append(sheet);
  host.id="jt-radar";
  host.innerHTML='<button class="jt-near" aria-label="查看灵识全图"><canvas width="144" height="144"></canvas></button><button class="pn dark jt-fold"></button>';
  document.getElementById("top-r").append(host);
  const toggle=host.querySelector(".jt-fold"), small=host.querySelector("canvas");
  const icons=buildSymbols(), frame=compass(), cache=new WeakMap();
  let folded=false, world=null, base=null, panel=null, pin=null, changed=false, elapsed=0, data=[], t=0;
  function fold(value) {
    folded=value;host.classList.toggle("fold",folded);
    toggle.textContent=folded?"罗盘":"−";toggle.setAttribute("aria-expanded",String(!folded));
    toggle.setAttribute("aria-label",folded?"展开罗盘":"收起罗盘");
    if(!value) update(0,true);
  }
  toggle.onclick=()=>{
    fold(!folded); G.sfx.ui();
    try{localStorage.setItem(KEY,folded?"1":"0");}catch{}
  };
  host.querySelector(".jt-near").onclick=open;
  let initial=false;try{initial=localStorage.getItem(KEY)==="1";}catch{}
  fold(initial);
  function reset() {
    world=base=pin=panel=null; data=[];t=elapsed=0;
  }
  function sync() {
    if(world!==G.W) reset();
  }
  function draw(c,big) {
    const ctx=c.getContext("2d"), m=c.width/2, zoom=big ? (FULL-2*PAD)/base.span : R/(P.fly?26:18);
    const x0=big ? base.cx:P.x, z0=big ? base.cz:P.z;
    ctx.clearRect(0,0,c.width,c.height);ctx.save();ctx.imageSmoothingEnabled=false;
    if(!big) {ctx.beginPath();ctx.arc(m,m,R+.5,0,TAU);ctx.clip();}
    ctx.fillStyle=INK;ctx.fillRect(0,0,c.width,c.height);
    const width=base.span*zoom, tx=m+(base.cx-x0)*zoom, ty=m+(base.cz-z0)*zoom;
    ctx.drawImage(base.c,Math.round(tx-width/2),Math.round(ty-width/2),Math.round(width),Math.round(width));
    if(big) {
      ctx.fillStyle="#f7da9b";ctx.font='12px "Fusion Pixel",monospace';ctx.textAlign="center";
      ctx.fillText("北",m,11);
      ctx.textAlign="left";ctx.fillText("十步",12,FULL-16);
      ctx.fillRect(12,FULL-12,Math.round(10*zoom),2);
    }
    function drawPoint(p) {
      let dx=(p.x-x0)*zoom,dy=(p.z-z0)*zoom;
      const track=["main","side","mark"].includes(p.k);
      if(!big && dx*dx+dy*dy>49*49) {
        if(!track) {if(dx*dx+dy*dy>R*R)return;}
        else {const f=48/Math.hypot(dx,dy);dx*=f;dy*=f;}
      }
      const size=(big?1.55:1)*(track?1.4:1), len=Math.round(size*11);
      const x=m+dx,y=m+dy;
      if(track) disk(ctx,x,y,len*.4+Math.sin(t*5)*1.4,SYMBOLS[p.k][1],1);
      ctx.drawImage(icons[p.k],Math.round(x-len/2),Math.round(y-len/2),len,len);
    }
    for(const p of data) drawPoint(p);
    if(pin)drawPoint(pin);
    hero(ctx,m+(P.x-x0)*zoom,m+(P.z-z0)*zoom,P.face,big);ctx.restore();
    if(!big) ctx.drawImage(frame,0,0);
  }

  function update(dt,force=false) {
    if(!G.S || !G.W || !G.isPlay()) return;
    if(panel && (!ui.panelOpen || !panel.map.isConnected)) panel=null;
    if(!panel && (folded || ui.panelOpen)) return;
    if(world!==G.W) {sync();world=G.W;force=true;}
    elapsed+=dt;t+=dt;
    const interval=panel?1/12:1/30;
    if(!force && elapsed<interval) return;
    elapsed%=interval;
    if(!base || changed!==G.W.barrier?.box.off) {
      changed=G.W.barrier?.box.off;
      const old=cache.get(world);
      base=old && old.barrier===changed ? old : terrain(curMap());
      base.barrier=changed;cache.set(world,base);
    }
    data=markers(G);
    if(panel) {
      draw(panel.map,true);
      const label=pin ? pin.n+" · 相距 "+Math.round(Math.hypot(P.x-pin.x,P.z-pin.z))+" 步" :
        curMap().zoneOf(P.x,P.z)+" · "+Math.round(P.x)+", "+Math.round(P.z);
      if(panel.info.textContent!==label)panel.info.textContent=label;
    } else draw(small,false);
  }
  function pick(p) {
    pin=p ? {...p,k:"mark"}:null;
    update(0,true);
  }
  function locate(e) {
    if(!panel || !base) return;
    const box=panel.map.getBoundingClientRect(),zoom=(FULL-2*PAD)/base.span;
    const x=base.cx+((e.clientX-box.left)/box.width-.5)*FULL/zoom;
    const z=base.cz+((e.clientY-box.top)/box.height-.5)*FULL/zoom;
    let best=null, dist=11/zoom;
    for(const p of data) {
      const d=Math.hypot(p.x-x,p.z-z);
      if(d<=dist) {dist=d;best=p;}
    }
    if(best) return pick(best);
    const map=curMap(), b=map.bounds;
    if(x>=b.x0 && x<=b.x1 && z>=b.z0 && z<=b.z1)
      pick({x,z,n:map.zoneOf(x,z)+(map.blocked(x,z,false)?" · 难以落脚":"")});
  }

  function open() {
    if(!G.isPlay() || G.busy() || ui.dlgOpen || ui.panelOpen) return;
    if(world!==G.W) { reset();world=G.W; }
    G.sfx.open();
    const dismiss=()=>{panel=null;ui.closePanel();update(0,true);};
    const body=ui.openPanel("灵识罗盘 · "+curMap().name,`<div id="jt-map-wide">
      <canvas id="jt-map-full" width="${FULL}" height="${FULL}" aria-label="全图，点按以标记"></canvas>
      <div><div class="jt-info"></div><div class="jt-key"></div>
      <small>白锥为朝向，北上南下。点选地标或空地，在罗盘上留下引路旗。</small>
      <div class="jt-ports"></div></div></div>`,
      [["清除标记",()=>pick(null)],["合上",dismiss]],null,null,{dismiss});
    panel={map:body.querySelector("#jt-map-full"),info:body.querySelector(".jt-info")};
    panel.map.onclick=locate;
    const key=body.querySelector(".jt-key"), links=body.querySelector(".jt-ports");
    for(const [id,[name]] of Object.entries(SYMBOLS)) {
      const tag=document.createElement("span"), ic=canvas(11);
      ic.getContext("2d").drawImage(icons[id],0,0); tag.append(ic,name);key.append(tag);
    }
    update(0,true);
    for(const p of data) if(["portal","main","side"].includes(p.k)) {
      const b=document.createElement("button");b.className="op";b.textContent=p.n;
      b.onclick=()=>pick(p); links.append(b);
    }
  }
  return {update,reset,sync,open,fold,get folded(){return folded;},
    snapshot(){return {map:world===G.W?G.mapId:null,marks:data.map(p=>({...p})),pin:pin?{...pin}:null};}};
}
