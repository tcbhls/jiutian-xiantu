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
const cooldowns = ["cd1", "cd2", "cd3", "dashCd", "potCd", "inv", "hurtT", "castT", "combat", "comboT", "shock", "rootT"];
export function stepPlayer(P, dt) {
  for (const key of cooldowns) P[key] = clamp(P[key] - dt, 0, 3600);
  P.shield = clamp(P.shield, 0, P.maxHp);
  P.hp = clamp(finite(P.hp, P.maxHp), 0, P.maxHp);
  P.mp = clamp(P.mp, 0, P.maxMp);
  P.vx = finite(P.vx); P.vz = finite(P.vz); P.face = finite(P.face);
}
export function resetPlayer(P, full) {
  Object.assign(P, {
    vx: 0, vz: 0, atkI: -1, lastAtk: -1, atkT: 0, atkHit: false, atkQueued: false,
    comboT: 0, dashT: 0, inv: 0, hurtT: 0, castT: 0, combat: 0, stepT: 0, medT: 0,
    regenT: 0, shock: 0, rootT: 0, shield: 0, shieldT: 0, fly: false
  });
  if (full) Object.assign(P, { cd1: 0, cd2: 0, cd3: 0, potCd: 0, dashCd: 0, medXp: 0, deadT: 0 });
}
