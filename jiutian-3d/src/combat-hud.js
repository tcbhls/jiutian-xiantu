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


// 角色旁的像素弧环与技能键共读一套计时。画布只在弧段像素发生变化时重绘。
export function createArcHud(G) {
  const {P,gfx,ui}=G, canvas=document.createElement("canvas");
  canvas.width=canvas.height=108;
  canvas.id="jt-arc"; canvas.setAttribute("aria-hidden","true");
  canvas.style.cssText="position:absolute;left:0;top:0;pointer-events:none;image-rendering:pixelated;display:none";
  document.getElementById("world").after(canvas);
  const ctx=canvas.getContext("2d"), screen={}, center={x:0,y:0,z:0};
  const unit=x=>Math.max(0,Math.min(1,x||0));
  let age=2, opacity=0, lastMp=1, echo=1, prevKey=null, transform="", width=0;
  function segment(radius,a,b,thickness,ink) {
    if(b<=a) return;
    ctx.beginPath();ctx.arc(54,54,radius,a,b);
    ctx.lineWidth=thickness;ctx.strokeStyle=ink;ctx.stroke();
  }
  function point(radius,angle,color,r=1) {
    const x=Math.round(54+radius*Math.cos(angle)), y=Math.round(54+radius*Math.sin(angle));
    ctx.fillStyle=color;ctx.fillRect(x-r,y-r,r*2+1,r*2+1);
  }
  function paint(mp,ghost,charges,ready,recovery,combo) {
    const key=((((Math.round(mp*100)*101+Math.round(ghost*100))*3+charges)*3+ready)*61+
      Math.round(recovery*60))*51+Math.round(combo*50);
    if(key===prevKey) return;
    prevKey=key;ctx.clearRect(0,0,108,108);
    const start=-.91, sweep=1.53, end=start+sweep;
    segment(45,start-.035,end+.035,6,"#11162ad9");
    segment(45,start,end,3,"#36405a");
    segment(45,start,start+sweep*ghost,3,"#ffdb86");
    segment(45,start,start+sweep*mp,3.5,"#677eff");
    segment(46,start,start+sweep*mp,1.6,"#93ddff");
    if(mp>0) point(45,start+sweep*mp,"#ffebb5");
    point(45,start,"#ffe3a0");point(45,end,"#ffe3a0");
    for(let i=0;i<charges;i++) {
      const a=start+i*sweep/charges+.033,b=start+(i+1)*sweep/charges-.033;
      const full=i<ready, f=full?1:i===ready?recovery:0;
      segment(38,a-.016,b+.016,4.8,"#0e2024df");
      segment(38,a,b,2.5,"#355354");
      segment(38,a,a+(b-a)*f,2.8,full?"#73f6c9":"#f1b654");
      if(f>0) point(38,a+(b-a)*f,full?"#ccffdf":"#fff2b8",.5);
    }
    if(combo>0) {
      segment(43,.72,1.47,5,"#351622e0");
      segment(43,.74,1.45,2,"#833442");
      segment(43,.74,.74+.71*combo,2.8,"#ff7043");
      segment(42,.74,.74+.71*combo,1.4,"#ffd782");
      point(43,.74+.71*combo,"#fff2b9");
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
