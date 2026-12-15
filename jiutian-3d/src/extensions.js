// 玩法模块只接收当前会话上下文；切档时不留存旧档引用。
import { createUpdater } from "./updater.js";
import { createCutin } from "./ult-cutin.js";
import { createZiwei } from "./ziwei.js";
import { createChapter5 } from "./chapter5.js";
import { createWar } from "./sect-war.js";
import { createMinimap } from "./minimap.js";
import { createCodex } from "./codex-book.js";
import { createSlots } from "./save-slots.js";
import { createWorldEncounters } from "./world-encounters.js";
import { createAbode } from "./abode.js";
import { createBounties } from "./bounty-rumors.js";
import { createRedDust } from "./red-dust.js";

export function mountExtensions(G) {
  G.RD = createRedDust(G);
  G.HOME = createAbode(G);
  G.BOARD = createBounties(G);
  G.WE = createWorldEncounters(G);
  G.radar = createMinimap(G); G.atlas = createCodex(G); G.SLOTS = createSlots(G);
  G.WAR = createWar(G); G.C5 = createChapter5(G);
  G.ZW=createZiwei(G); G.CUT=createCutin(G); G.UPDATER=createUpdater(G);
  const plugins = [G.ZW,G.WAR,G.C5,G.radar,G.atlas,G.SLOTS,G.RD,G.HOME,G.BOARD,G.WE];
  G.ext = {
    update(dt) { for (const p of plugins) p.update?.(dt); },
    sync() { for (const p of plugins) p.sync?.(); },
    reset() { for (const p of plugins) p.reset?.(); },
    onKill(f) { for (const p of plugins) p.onKill?.(f); },
    spots() { const out=[]; for (const p of plugins) if (p.spots) out.push(...p.spots()); return out; },
    tabs() { return ["洞府","悬赏","图鉴"]; },
    menu(name,acts,reopen) {
      const page = name==="洞府" ? G.HOME.page(reopen) : name==="图鉴" ? G.atlas.page(reopen) : null;
      if (page) { acts.push(...page.acts); return page.body; }
      let body = name==="设置" ? G.CUT.settings(acts,reopen)+G.UPDATER.settings(acts) : "";
      for (const p of plugins) body += p.menu?.(name,acts,reopen) || "";
      return body;
    }
  };
}
