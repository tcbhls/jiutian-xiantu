import { fate } from "./ziwei-bonus.js";
// 共用命中几何。延时技只存发招坐标，不把角色引用当作会移动的阵心。
import { resolveMove } from "./world.js";
export const live = f => f && !f.dead && !f.removed && !(f.hiddenT > 0);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const point = (a, d = 0, face = a.face || 0) => ({ x: a.x + Math.sin(face) * d, z: a.z + Math.cos(face) * d });
export function within(G, c, r) {
  return G.foes.filter(f => live(f) && dist(f, c) <= r + f.d.r);
}
export function strip(G, c, face, range, width) {
  const u = Math.sin(face), v = Math.cos(face);
  return G.foes.filter(f => {
    if (!live(f)) return false;
    const x = f.x - c.x, z = f.z - c.z, t = x * u + z * v;
    return t >= -f.d.r && t <= range + f.d.r && Math.abs(x * v - z * u) < width + f.d.r;
  });
}
export function moveTo(a, b, rate = 1) {
  const dx = (b.x - a.x) * rate, dz = (b.z - a.z) * rate;
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.4));
  for (let i = 0; i < n; ++i) resolveMove(a, a.x + dx / n, a.z + dz / n, a.d ? a.d.r * 0.8 : 0.34);
}
export function lift(f, duration = 0.55) {
  if (!live(f)) return;
  f.airT = f.airMax = duration;
  f.stun = Math.max(f.stun, duration);
}
export function repeat(G, n, interval, fn, delay = 0) {
  const epoch = G.combatEpoch;
  for (let i = 0; i < n && epoch === G.combatEpoch; ++i) {
    const t = delay + i * interval;
    if (!t) fn(i);
    else G.fx.schedule(t, () => { if (epoch === G.combatEpoch && !G.P.dead) fn(i); });
  }
}
export function shield(P, ratio) {
  P.shield = Math.min(P.maxHp, (P.shield || 0) + P.maxHp * ratio);
  P.shieldT = Math.max(P.shieldT || 0, 6);
}
export function heal(G, hp = 0, mp = 0) {
  const P = G.P;
  if (P.dead) return;
  P.hp = Math.min(P.maxHp, P.hp + hp*fate(G.S).regen); P.mp = Math.min(P.maxMp, P.mp + mp);
  G.refreshHud();
}
export function glyph(symbol, color, shape = 0) {
  const path = ["M12 62L62 12L112 62L62 112Z", "M15 75Q68 105 108 24Q100 92 48 110Z", "M14 42L35 85L64 16L93 85L114 42L97 105H31Z"][shape];
  return "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><circle cx="64" cy="64" r="60" fill="#102033" stroke="' + color + '" stroke-width="5"/><path d="' + path + '" fill="' + color + '" opacity=".26" stroke="' + color + '" stroke-width="4"/><text x="64" y="88" font-family="serif" font-size="69" font-weight="bold" fill="#fff4ce" text-anchor="middle">' + symbol + '</text></svg>');
}
