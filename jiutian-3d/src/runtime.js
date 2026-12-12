// 共享数值边界和临时战斗状态。入档清洗与逐帧检查分开，避免热路径遍历整份存档。
export const rnd = (a, b) => a + Math.random() * (b - a);
export const finite = (v, fallback = 0) => Number.isFinite(v) ? v : fallback;
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, finite(v, lo)));
export const owns = (table, key) => typeof key === "string" && Object.prototype.hasOwnProperty.call(table, key);
export const record = v => v && typeof v === "object" && !Array.isArray(v);
export function angDiff(a, b) {
  const d = finite(a - b) % (2 * Math.PI);
  return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d;
}
// 连段只在收招与已命中垫步时产生窗口，消费窗口时立即抹掉上式。
export function clearCombo(P) {
  P.atkI = P.lastAtk = -1;
  P.atkT = P.comboT = P.comboMax = 0;
  P.atkHit = P.atkQueued = false;
}
export function finishCombo(P, style, dodge = false) {
  const i = P.atkI, canLink = i >= 0 && i < style.atk.length - 1 && (!dodge || P.atkHit);
  clearCombo(P);
  if (!canLink) return;
  P.lastAtk = i;
  P.comboT = P.comboMax = dodge ? .95 : (style.atk[i].comboWin || style.comboWin || style.atk[0].comboWin || 1.15);
}
export function nextAttack(P, count) {
  return P.comboT > 0 && P.lastAtk >= 0 && P.lastAtk + 1 < count ? P.lastAtk + 1 : 0;
}
const cooldowns = ["cd1", "cd2", "cd3", "potCd", "inv", "hurtT", "castT", "combat", "comboT", "shock", "rootT"];
export function stepPlayer(P, dt) {
  if (P.hurtT > 0) clearCombo(P);
  for (const key of cooldowns) P[key] = clamp(P[key] - dt, 0, 3600);
  if (P.atkI < 0 && P.comboT <= 1e-8) { P.lastAtk = -1; P.comboMax = P.comboT = 0; }
  P.shield = clamp(P.shield, 0, P.maxHp);
  P.hp = clamp(finite(P.hp, P.maxHp), 0, P.maxHp);
  P.mp = clamp(P.mp, 0, P.maxMp);
  P.vx = finite(P.vx); P.vz = finite(P.vz); P.face = finite(P.face);
}
export function resetPlayer(P, full) {
  Object.assign(P, {
    vx: 0, vz: 0, atkI: -1, lastAtk: -1, atkT: 0, atkHit: false, atkQueued: false,
    comboT: 0, comboMax: 0, dashT: 0, inv: 0, hurtT: 0, castT: 0, combat: 0, stepT: 0, medT: 0,
    regenT: 0, shock: 0, rootT: 0, shield: 0, shieldT: 0, fly: false
  });
  if (full) Object.assign(P, { cd1: 0, cd2: 0, cd3: 0, potCd: 0, dashCd: 0, medXp: 0, deadT: 0 });
}
