import { resolveIconUrl } from "./items.js";
import { spiritSlots } from "./special-weapons.js";
import { ensureGongfa, gongfaStats, checkGongfaEquip } from "./gongfa.js";
import { manaCost } from "./ziwei-bonus.js";
import { MOVE_ARTS } from "./movement-arts.js";
let atkName, lastArt, hud;
const names = ["一式","二式","三式","四式","五式","六式"];
export function updateCombatHud({ S,P,MA,ui }) {
  if (!S) return;
  if (!hud) {
    const atk = document.querySelector("#b-atk"), dash = document.querySelector("#b-dash");
    hud = { label:atk.querySelector(".sk-lb"), bar:atk.querySelector(".combo"), dash,
      badge:dash.querySelector(".charges"), icon:dash.querySelector(".sk-ic"),
      name:dash.querySelector(".sk-lb"), mp:dash.querySelector(".mp") };
  }
  const next = P.comboT > 0 ? names[P.lastAtk+1] : atkName;
  if (next && hud.label.textContent !== next) hud.label.textContent = next;
  const ratio = P.comboMax > 0 ? Math.min(1,P.comboT/P.comboMax) : 0;
  if (hud.ratio !== ratio) { hud.bar.style.transform = "scaleX("+ratio+")"; hud.ratio = ratio; }
  const a = MA.stats();
  if (lastArt !== a) {
    lastArt = a;
    const d = MOVE_ARTS[S.moveSlot];
    hud.icon.src = resolveIconUrl(d.icon); hud.name.textContent = d.lb;
    hud.mp.textContent = a.mp; hud.dash.title = d.n+" · "+a.desc;
    hud.dash.setAttribute("aria-label",hud.dash.title);
  }
  const badge = a.charges > 1 ? "×"+P.dashCharges : "";
  if (hud.badge.textContent !== badge) hud.badge.textContent = badge;
  hud.dash.classList.toggle("off",P.mp < a.mp);
  ui.setCd("#b-dash",P.dashCharges ? 0 : P.dashCd/(P.dashCdMax||a.cd));
}

/** 刷新右下角普攻与 Q / E / U 三槽按钮（如意棒与传世神兵接管 Q/E，其余读取玩家功法配招） */
export function syncSkills(G,st,sid,ATK_ICONS) {
  const S = G.S; if (!S) return;
  const lockedQE = spiritSlots(S), level = G.DEV?.isFree() ? Infinity : S.realm;
  ensureGongfa(S, sid);
  const setBtn = (sel, ic, lb, mp, off) => {
    const b = document.querySelector(sel); if (!b) return;
    const resolvedIc = resolveIconUrl(ic);
    const img = b.querySelector(".sk-ic"), sp = b.querySelector(".sk-lb"), m = b.querySelector(".mp");
    if (img && img.getAttribute("src") !== resolvedIc) img.setAttribute("src", resolvedIc);
    if (sp && sp.textContent !== lb) sp.textContent = lb;
    if (sel === "#b-s1" || sel === "#b-s2") {
      const sk = lockedQE && st[sel === "#b-s1" ? "q" : "e"];
      b.title = sk ? "[神兵器灵] " + sk.n + " · " + sk.d : lb;
      b.setAttribute("aria-label", b.title);
      b.classList.toggle("spirit", !!sk);
    }
    if (m) m.textContent = mp != null ? mp : "";
    b.classList.toggle("off", !!off);
  };
  atkName = st.short;
  setBtn("#b-atk", st.atkIc, G.P.comboT > 0 ? names[G.P.lastAtk+1] || st.short : st.short, null, false);

  if (lockedQE) {
    setBtn("#b-s1", st.q.ic, st.q.lb, manaCost(S,sid,st.q.mp), level < 1);
    setBtn("#b-s2", st.e.ic, st.e.lb, manaCost(S,sid,st.e.mp), sid === "rod" ? level < 2 : level < 1);
  } else {
    const qOk = S.slots.q && checkGongfaEquip(S, S.slots.q, sid).ok;
    const eOk = S.slots.e && checkGongfaEquip(S, S.slots.e, sid).ok;
    const qSt = qOk && gongfaStats(S, S.slots.q, sid);
    const eSt = eOk && gongfaStats(S, S.slots.e, sid);
    if (qSt) setBtn("#b-s1", qSt.d.ic, qSt.d.lb, qSt.mp, level < 1);
    else setBtn("#b-s1", ATK_ICONS.empty, "未配", "", true);
    if (eSt) setBtn("#b-s2", eSt.d.ic, eSt.d.lb, eSt.mp, level < 1);
    else setBtn("#b-s2", ATK_ICONS.empty, "未配", "", true);
  }
  const uOk = S.slots.u && checkGongfaEquip(S, S.slots.u, sid).ok;
  const uSt = uOk && gongfaStats(S, S.slots.u, sid);
  const b3 = document.getElementById("b-s3");
  if (b3) {
    b3.classList.toggle("hide", !uSt && !lockedQE);
    if (lockedQE && !uSt) setBtn("#b-s3", ATK_ICONS.empty, "未配", "", true);
    if (uSt) setBtn("#b-s3", uSt.d.ic, uSt.d.lb, uSt.mp, level < 1);
  }
}


// 角色旁的像素弧环与技能键共读一套计时。画布只在弧段像素发生变化时重绘，兼具像素锐度与鎏金微光质感。
export function createArcHud(G) {
  const {P,gfx,ui}=G, canvas=document.createElement("canvas");
  canvas.width=canvas.height=108;
  canvas.id="jt-arc"; canvas.setAttribute("aria-hidden","true");
  canvas.style.cssText="position:absolute;left:0;top:0;pointer-events:none;image-rendering:pixelated;display:none;filter:drop-shadow(0 0 3px rgba(8,12,24,.72))";
  document.getElementById("world").after(canvas);
  const ctx=canvas.getContext("2d"), screen={}, center={x:0,y:0,z:0};
  const unit=x=>Math.max(0,Math.min(1,x||0));
  let age=2, opacity=0, lastMp=1, echo=1, prevKey=null, transform="", width=0;
  function segment(radius,a,b,thickness,ink,cap="butt") {
    if(b<=a) return;
    ctx.beginPath();ctx.arc(54,54,radius,a,b);
    ctx.lineCap=cap;ctx.lineWidth=thickness;ctx.strokeStyle=ink;ctx.stroke();
  }
  function diamond(radius,angle,color,core,r=1.6) {
    const x=Math.round(54+radius*Math.cos(angle)), y=Math.round(54+radius*Math.sin(angle));
    ctx.fillStyle="#101420";ctx.fillRect(x-Math.ceil(r)-1,y-Math.ceil(r)-1,Math.ceil(r)*2+2,Math.ceil(r)*2+2);
    ctx.fillStyle=color;ctx.fillRect(x-Math.round(r),y-Math.round(r),Math.round(r)*2,Math.round(r)*2);
    if(core) { ctx.fillStyle=core;ctx.fillRect(x,y,1,1); }
  }
  function notch(radius,angle,len,color) {
    const c=Math.cos(angle), s=Math.sin(angle);
    ctx.beginPath();
    ctx.moveTo(54+(radius-len)*c,54+(radius-len)*s);
    ctx.lineTo(54+(radius+len)*c,54+(radius+len)*s);
    ctx.lineWidth=1.2;ctx.strokeStyle=color;ctx.stroke();
  }
  function paint(mp,ghost,charges,ready,recovery,combo) {
    const key=((((Math.round(mp*100)*101+Math.round(ghost*100))*3+charges)*3+ready)*61+
      Math.round(recovery*60))*51+Math.round(combo*50);
    if(key===prevKey) return;
    prevKey=key;ctx.clearRect(0,0,108,108);
    const start=-.92, sweep=1.54, end=start+sweep;

    // 1. 外弧 · 灵力环（玄墨外槽 + 暖金消耗残影 + 靛青苍蓝渐变 + 顶缘微光 + 四分刻度 + 鎏金玉扣端饰）
    const mpGrad=ctx.createLinearGradient(76,12,96,78);
    mpGrad.addColorStop(0,"#7fe4ff");
    mpGrad.addColorStop(.52,"#4e8dff");
    mpGrad.addColorStop(1,"#3a5ce8");
    segment(45,start-.045,end+.045,7.2,"#0c1222e6");
    segment(45,start-.018,end+.018,5.0,"#202b44");
    segment(45,start,end,3.2,"#2e3c5c");
    if(ghost>mp+.005) {
      segment(45,start,start+sweep*ghost,3.4,"#f5cb6e");
      segment(46,start,start+sweep*ghost,1.2,"#fff1bc");
    }
    if(mp>0) {
      segment(45,start,start+sweep*mp,3.8,mpGrad);
      segment(46.2,start,start+sweep*mp,1.4,"#a8eeff");
      diamond(45,start+sweep*mp,"#ffd982","#ffffff",1.6);
    }
    // 三枚四分刻度细痕，直观读出灵力余量
    for(let q=1;q<=3;q++) notch(45,start+sweep*(q/4),2.1,"#0c1222aa");
    diamond(45,start-.02,"#e8be6c","#fff4cc",1.4);
    diamond(45,end+.02,"#e8be6c","#fff4cc",1.4);

    // 2. 内弧 · 身法充能环（翡翠青玉就绪段 / 温润琥珀充能段，分节清晰）
    const dashGrad=ctx.createLinearGradient(70,18,86,74);
    dashGrad.addColorStop(0,"#8effdc");
    dashGrad.addColorStop(1,"#2fd69b");
    const cdGrad=ctx.createLinearGradient(70,18,86,74);
    cdGrad.addColorStop(0,"#ffe184");
    cdGrad.addColorStop(1,"#d98732");
    for(let i=0;i<charges;i++) {
      const pad=charges>1?.042:.024;
      const a=start+i*sweep/charges+pad, b=start+(i+1)*sweep/charges-pad;
      const full=i<ready, f=full?1:i===ready?recovery:0;
      segment(37.5,a-.022,b+.022,5.6,"#0a1a20e6");
      segment(37.5,a,b,2.8,"#244246");
      if(f>0) {
        segment(37.5,a,a+(b-a)*f,3.0,full?dashGrad:cdGrad);
        segment(38.4,a,a+(b-a)*f,1.1,full?"#d4ffef":"#fff2c2");
        diamond(37.5,a+(b-a)*f,full?"#a6ffe2":"#ffe596","#ffffff",1.1);
      }
    }

    // 3. 底弧 · 普攻连段限时续接环（朱赤鎏金渐变 + 末端跳动星点）
    if(combo>0) {
      const cStart=.74, cEnd=1.46, cNow=cStart+(cEnd-cStart)*combo;
      const cGrad=ctx.createLinearGradient(82,78,56,96);
      cGrad.addColorStop(0,"#ff523b");
      cGrad.addColorStop(.6,"#ff8a3d");
      cGrad.addColorStop(1,"#ffd978");
      segment(43,cStart-.03,cEnd+.03,5.8,"#2a1018e6");
      segment(43,cStart,cEnd,2.4,"#6e2836");
      segment(43,cStart,cNow,3.0,cGrad);
      segment(41.8,cStart,cNow,1.2,"#ffe496");
      diamond(43,cNow,"#ff8852","#fff6cc",1.4);
    }
  }
  function reset() {
    age=2;opacity=0;lastMp=echo=1;prevKey=null;
    canvas.style.display="none";
  }
  function draw(dt) {
    if(!G.isPlay() || P.dead || ui.dlgOpen || ui.panelOpen || !G.S) {
      if(opacity) reset();
      return;
    }
    const {cd,charges}=G.MA.stats(), ready=Math.min(charges,P.dashCharges||0);
    const mp=unit(P.mp/P.maxMp), combo=unit(P.comboT/P.comboMax);
    if(mp<lastMp) echo=Math.max(echo,lastMp);
    lastMp=mp; echo=Math.max(mp,echo-dt*.74);
    const active=P.combat>0 || mp<1 || P.hp<P.maxHp || ready<charges || combo>0;
    age=active?0:age+dt;
    const opacityNext=unit(opacity+(age<2?dt*7:-dt*2.7));
    if(opacity!==opacityNext) {
      opacity=opacityNext;
      canvas.style.opacity=String(opacity*.9);
      canvas.style.display=opacity?"block":"none";
    }
    if(!opacity) return;
    center.x=P.x;center.y=P.y+.93;center.z=P.z;gfx.project(center,screen);
    const short=Math.min(gfx.w,gfx.h);
    const size=Math.round(Math.max(106,Math.min(358,.34*short*gfx.zoom)));
    if(width!==size) { width=size;canvas.style.width=canvas.style.height=size+"px"; }
    // 贴近右边缘或进入罗盘所在的右上扇区时翻到左侧。
    const flip=screen.x+size*.5>gfx.w || (screen.x+size*.5>gfx.w-short*.34 && screen.y-size*.4<short*.53);
    const pos="translate3d("+Math.round(screen.x-size/2)+"px,"+Math.round(screen.y-size/2)+"px,0)"+(flip?" scaleX(-1)":"");
    if(pos!==transform) { transform=pos;canvas.style.transform=pos; }
    const cool=1-unit(P.dashCd/(P.dashCdMax||cd));
    paint(Math.round(mp*100)/100,Math.round(echo*100)/100,charges,ready,Math.round(cool*60)/60,Math.ceil(combo*50)/50);
  }
  return {draw,reset};
}
