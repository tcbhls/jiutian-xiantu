import { resolveIconUrl } from "./items.js";
import { spiritSlots } from "./special-weapons.js";
import { ensureGongfa, gongfaStats, checkGongfaEquip } from "./gongfa.js";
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
  ui.setCd("#b-dash",P.dashCharges ? 0 : P.dashCd/a.cd);
}

/** 刷新右下角普攻与 Q / E / U 三槽按钮（如意棒与传世神兵接管 Q/E，其余读取玩家功法配招） */
export function syncSkills(G,st,sid,ATK_ICONS) {
  const S = G.S; if (!S) return;
  const lockedQE = spiritSlots(S);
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
    setBtn("#b-s1", st.q.ic, st.q.lb, st.q.mp, S.realm < 1);
    setBtn("#b-s2", st.e.ic, st.e.lb, st.e.mp, sid === "rod" ? S.realm < 2 : S.realm < 1);
  } else {
    const qOk = S.slots.q && checkGongfaEquip(S, S.slots.q, sid).ok;
    const eOk = S.slots.e && checkGongfaEquip(S, S.slots.e, sid).ok;
    const qSt = qOk && gongfaStats(S, S.slots.q, sid);
    const eSt = eOk && gongfaStats(S, S.slots.e, sid);
    if (qSt) setBtn("#b-s1", qSt.d.ic, qSt.d.lb, qSt.mp, S.realm < 1);
    else setBtn("#b-s1", ATK_ICONS.empty, "未配", "", true);
    if (eSt) setBtn("#b-s2", eSt.d.ic, eSt.d.lb, eSt.mp, S.realm < 1);
    else setBtn("#b-s2", ATK_ICONS.empty, "未配", "", true);
  }
  const uOk = S.slots.u && checkGongfaEquip(S, S.slots.u, sid).ok;
  const uSt = uOk && gongfaStats(S, S.slots.u, sid);
  const b3 = document.getElementById("b-s3");
  if (b3) {
    b3.classList.toggle("hide", !uSt && !lockedQE);
    if (lockedQE && !uSt) setBtn("#b-s3", ATK_ICONS.empty, "未配", "", true);
    if (uSt) setBtn("#b-s3", uSt.d.ic, uSt.d.lb, uSt.mp, S.realm < 1);
  }
}

