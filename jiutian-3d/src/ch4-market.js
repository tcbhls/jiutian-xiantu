import { fate } from "./ziwei-bonus.js";
// 天机竞拍与黄沙黑市。报价不动账，落槌时再次核验钱与物，防止撤牌或旧面板重复结算。
import { LINES as L } from "./ch4-lines.js";
import { bagAdd, bagCount } from "./items.js";

const lots = [
  ["star_iron","星陨铁 ×2",160,30,2],
  ["millennium_zhi","千年灵芝",220,40,1],
  ["shouyuan_dan","延寿灵丹",280,50,1],
  ["gf_sword_star","珍本 · 九天星辰剑诀",480,80,1]
];
export function createMarket4(G,{commit,show,teach,move,fight,dialog}) {
  const {ui,API:A} = G;
  const qgs = "钱管事", dyq = "独眼老七";
  function pay(s,n) {
    if (G.S !== s || n <= 0) return false;
    if (s.coin < n) { ui.toast(L.poor[0]); return false; }
    s.coin -= n; return true;
  }
  function auction() {
    const s = G.S, acts = [];
    let html = "<p>" + L.lots[0] + "</p><p>持有灵石：" + s.coin + "　·　撤牌不扣灵石</p>";
    for (const [i,lot] of lots.entries()) {
      const [id,name,price,step] = lot;
      const known = !!s.gf[id];
      html += '<p><button class="op' + (known ? ' dis' : '') + '" data-i="' + i + '">' +
        name + (known ? " · 已习得" : G.DEV?.isFree() ? " · 调试免耗领取" : "　起拍 " + price + " · 加价 " + step) + "</button></p>";
      acts.push(() => {
        if (G.S !== s || known || !ui.panelOpen) return;
        ui.closePanel();
        if (G.DEV?.isFree()) return award(lot);
        bid(s,lot,price);
      });
    }
    ui.openPanel("万宝拍卖行 · 天机奇珍",html,[["离席",() => ui.closePanel()]],null,acts);
  }
  function award([id,,,,count]) {
    if (id === "gf_sword_star") teach(id); else A.give({bag:{[id]:count}});
    commit(); show(qgs,L.sold);
  }
  function bid(s,lot,price) {
    const [id,name,first,step] = lot, next = price + step;
    show(qgs,[...(price === first ? L.bid : L.outbid),name + "　现价 " + price + " 灵石 · 持有 " + s.coin],[
      ["举牌 " + next + " 灵石",() => {
        if (s.coin < next) return show(qgs,L.poor);
        if (price === first && (!fate(s).lu || Math.random()>=.18)) return bid(s,lot,next + step);
        if (s.gf[id] || !pay(s,next)) return;
        award(lot);
      }],["撤牌",null]
    ]);
  }
  function priceForCores(s) {
    // 一阶十石、二阶三十石，万宝行统一加三成。
    return (10 * bagCount(s,"core1") + 30 * bagCount(s,"core2")) * 13 / 10;
  }
  function money() {
    const s = G.S;
    return dialog(qgs,L.auction,[
      ["高价出售全部妖丹（+30%）· " + priceForCores(s) + " 灵石",() => {
        const coin = priceForCores(s);
        if (!coin) return ui.toast("行囊中没有妖丹");
        for (const id of ["core1","core2"]) bagAdd(s,id,-bagCount(s,id));
        A.give({coin}); commit();
      }],
      ["天机奇珍竞拍",auction]
    ]);
  }
  function broker() {
    const s = G.S, f = s.flags, ops = [], price = n => Math.ceil(n*G.BOARD.discount("black")), cost = price(f.ghostBought ? 150 : 300);
    if (!f.c4_dyq) ops.push(["买暗账线索 · " + cost + " 灵石",() => {
      if (f.c4_dyq || !pay(s,cost)) return;
      f.c4_dyq = 1; commit(); show(dyq,L.clue);
    }],["打服黑市护卫",() => fight("thug","black_thug",-9,0)]);
    else ops.push(["再问暗账去向",() => show(dyq,L.clue)]);
    const tuition = n => G.DEV?.isFree() ? "调试免耗" : price(n)+" 灵石";
    if (!s.moveArts.ma_shadow) ops.push(["购血影瞬步 · " + tuition(360),() => {
      if (!s.moveArts.ma_shadow && (G.DEV?.isFree() || pay(s,price(360)))) { move("ma_shadow"); commit(); }
    }]);
    if (!s.gf.gf_misc_dragon_trap) ops.push(["购天机困龙阵 · " + tuition(420),() => {
      if (!s.gf.gf_misc_dragon_trap && (G.DEV?.isFree() || pay(s,price(420)))) { teach("gf_misc_dragon_trap"); commit(); }
    }]);
    ops.push(["黑市原石赌石 · " + price(80) + " 灵石",() => {
      if (!pay(s,price(80))) return;
      const roll = Math.random()*(fate(s).lu?.82:1), id = roll < .18 ? "star_iron" : roll < .55 ? "iceiron" : "iron";
      A.give({bag:{[id]:1}}); commit();
    }]);
    return dialog(dyq,f.c4_dyq ? L.broker : f.ghostBought ? L.familiar : L.black,ops);
  }
  return {money,broker};
}
