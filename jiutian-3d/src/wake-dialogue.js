import { LINES } from "./ch4-lines.js";

const DEATH_TALK = {
  town: { who: "柳三娘", lines: (lost,S) => ["（你在醉仙楼的长凳上醒来，额头上搭着块凉毛巾）", `醒了？${S.flags.c4_tide === "martyr_zdc" ? "巡城的弟兄" : "赵大川"}把你背回来的。药钱我从你袋里扣了${lost ? " " + lost + " 灵石" : "……算了，你也没几个钱"}。`, "下回量力而行。命只有一条，酒钱可以慢慢还。"] },
  penglai: { who: "云裳", lines: lost => ["（云裳将你扶到沧海殿外）潮势未歇，先在这里调息片刻。伤药耗去 " + lost + " 灵石。"] },
  sea: { who: "守祠人", lines: (lost) => ["（你在海神祠的蒲团上醒来，香炉里的烟还没散）", `海边的东西凶，莫要逞强。${lost ? `伤药钱 ${lost} 灵石，老头子替你垫过了，从你袋里取了。` : ""}`] },
  sect: { who: "陆小川", lines: (lost) => ["（你在山门内的石阶上醒来，伤口已被人用白布裹好）", `师兄你可算醒了！是巡山的师姐把你背回来的。${lost ? `伤药钱……我替你从袋里拿了 ${lost} 灵石。` : ""}`, "后山那种地方，下回别一个人硬闯啦。"] }
};
export function wakeDialogue(ui,S,mapId,lost,endTalk) {
  const wake = DEATH_TALK[mapId];
  if (wake) ui.talk(wake.who,wake.lines(lost,S),null,endTalk);
  else {
    const lines = LINES["wake_"+mapId] || ["（你在城门边醒来。伤药耗去 {cost} 灵石。）"];
    ui.talk("旁白",lines.map(l => l.replace("{cost}",lost)),null,endTalk);
  }
}
