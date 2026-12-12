// 玩法模块只接收当前会话上下文；切档时不留存旧档引用。
import { createRedDust } from "./red-dust.js";

export function mountExtensions(G) {
  G.RD = createRedDust(G);
  const plugins = [G.RD];
  G.ext = {
    update(dt) { for (const p of plugins) p.update?.(dt); },
    sync() { for (const p of plugins) p.sync?.(); },
    reset() { for (const p of plugins) p.reset?.(); },
    onKill(f) { for (const p of plugins) p.onKill?.(f); },
    spots() { const out=[]; for (const p of plugins) if (p.spots) out.push(...p.spots()); return out; },
    tabs() { return []; },
    menu(name,acts,reopen) {
      let body = "";
      for (const p of plugins) body += p.menu?.(name,acts,reopen) || "";
      return body;
    }
  };
}
