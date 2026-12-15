// 紫微命盘古风星图界面样式：左卷【天机命书】+ 右盘【十二宫三方四正玄金罗盘】，针对手机横屏与桌面双端深度优化。
const WHEEL_SVG = "data:image/svg+xml;utf8," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">` +
  `<circle cx="120" cy="120" r="113" fill="none" stroke="#e8c374" stroke-opacity=".36" stroke-width="1.3"/>` +
  `<circle cx="120" cy="120" r="104" fill="none" stroke="#e8c374" stroke-opacity=".22" stroke-width="1" stroke-dasharray="2 4"/>` +
  `<circle cx="120" cy="120" r="86" fill="none" stroke="#8ad9d0" stroke-opacity=".22" stroke-width="1.1"/>` +
  `<circle cx="120" cy="120" r="64" fill="none" stroke="#e8c374" stroke-opacity=".2" stroke-width=".9" stroke-dasharray="5 4"/>` +
  `<circle cx="120" cy="120" r="36" fill="none" stroke="#f5d58c" stroke-opacity=".18" stroke-width=".9"/>` +
  `<polygon points="120,14 195,45 226,120 195,195 120,226 45,195 14,120 45,45" fill="none" stroke="#e8c374" stroke-opacity=".22" stroke-width="1"/>` +
  `<polygon points="120,26 186,54 214,120 186,186 120,214 54,186 26,120 54,54" fill="none" stroke="#f5d58c" stroke-opacity=".14" stroke-width=".9" transform="rotate(22.5 120 120)"/>` +
  `<g stroke="#e8c374" stroke-opacity=".18" stroke-width=".8">` +
  `<line x1="120" y1="7" x2="120" y2="233"/><line x1="7" y1="120" x2="233" y2="120"/>` +
  `<line x1="39" y1="39" x2="201" y2="201"/><line x1="201" y1="39" x2="39" y2="201"/>` +
  `</g>` +
  `<g fill="#ffe9ad" fill-opacity=".46">` +
  `<circle cx="120" cy="14" r="2.2"/><circle cx="195" cy="45" r="1.8"/><circle cx="226" cy="120" r="2.2"/><circle cx="195" cy="195" r="1.8"/>` +
  `<circle cx="120" cy="226" r="2.2"/><circle cx="45" cy="195" r="1.8"/><circle cx="14" cy="120" r="2.2"/><circle cx="45" cy="45" r="1.8"/>` +
  `</g></svg>`
);

const CARET_SVG = "data:image/svg+xml;utf8," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 8"><path d="M1.5 1.5L6 6l4.5-4.5" fill="none" stroke="#e5c178" stroke-width="1.6" stroke-linecap="round"/></svg>`
);

export const ZIWEI_STYLE = `
#ziwei-dialog{
  --zw-gold:#f8d48b;--zw-gold2:#ffe3a8;--zw-faint:#c8b488;--zw-line:#967442;--zw-teal:#95e5d3;
  --zw-accent:#f5cb73;--zw-aura:rgba(245,203,115,.22);
  position:fixed;inset:0;z-index:1500;display:flex;align-items:center;justify-content:center;
  background:
    radial-gradient(ellipse at 65% 30%,rgba(30,48,68,.8),rgba(9,9,14,.96) 76%),
    radial-gradient(circle at 20% 78%,rgba(96,64,30,.26),transparent 54%);
  outline:none;touch-action:pan-y;
  padding:calc(var(--st) + 6px) calc(var(--sr) + 10px) calc(var(--sb) + 6px) calc(var(--sl) + 10px);
  color:#f5ebd4;font-size:clamp(12.5px,1.45vw,16px);line-height:1.42;
}
#ziwei-dialog[data-line="emperor"]{--zw-accent:#ffd573;--zw-aura:rgba(176,128,255,.26)}
#ziwei-dialog[data-line="wolf"]{--zw-accent:#ff8a6b;--zw-aura:rgba(232,78,62,.26)}
#ziwei-dialog[data-line="star"]{--zw-accent:#7fead8;--zw-aura:rgba(88,188,246,.26)}
#ziwei-dialog[data-line="peach"]{--zw-accent:#ff9ec2;--zw-aura:rgba(238,104,154,.26)}
#ziwei-dialog [hidden]{display:none!important}

#ziwei-dialog .zw-frame{
  position:relative;overflow:hidden;display:flex;flex-direction:column;
  width:min(1120px,100%);height:min(740px,100%);padding:0 .95em;
  background:
    repeating-linear-gradient(0deg,rgba(246,225,178,.016) 0 1px,transparent 1px 4px),
    radial-gradient(ellipse at 74% 48%,var(--zw-aura),transparent 58%),
    linear-gradient(135deg,#1b2229 0%,#111620 52%,#19161d 100%);
  border:1.5px solid #ecc67b;
  box-shadow:0 0 0 2.5px #0e1017,0 0 0 4px #856538,inset 0 0 48px rgba(6,8,12,.82),0 14px 64px rgba(0,0,0,.8);
}
#ziwei-dialog .zw-frame:before,#ziwei-dialog .zw-frame:after{
  content:"";position:absolute;inset:5px;pointer-events:none;z-index:2;
  background:
    linear-gradient(#f5cf82,#f5cf82) top left/16px 2px,
    linear-gradient(#f5cf82,#f5cf82) top left/2px 16px,
    linear-gradient(#f5cf82,#f5cf82) top right/16px 2px,
    linear-gradient(#f5cf82,#f5cf82) top right/2px 16px,
    linear-gradient(#f5cf82,#f5cf82) bottom left/16px 2px,
    linear-gradient(#f5cf82,#f5cf82) bottom left/2px 16px,
    linear-gradient(#f5cf82,#f5cf82) bottom right/16px 2px,
    linear-gradient(#f5cf82,#f5cf82) bottom right/2px 16px;
  background-repeat:no-repeat;opacity:.84;
}
#ziwei-dialog .zw-frame:after{inset:9px;opacity:.28;border:1px solid #d2aa62;background:none}

/* —— 顶栏与底栏 —— */
#ziwei-dialog header,#ziwei-dialog footer{
  display:flex;align-items:center;gap:.55em;color:var(--zw-gold);padding:.52em .15em;flex:none;position:relative;z-index:3;
}
#ziwei-dialog header{justify-content:space-between;border-bottom:1px solid rgba(212,168,94,.38)}
#ziwei-dialog .zw-title-wrap{display:flex;align-items:center;gap:.5em;min-width:0}
#ziwei-dialog .zw-seal-top{
  display:inline-flex;align-items:center;justify-content:center;width:1.55em;height:1.55em;flex:none;
  font-size:.92em;color:#ffeed2;background:linear-gradient(155deg,#9f2920,#691612);
  border:1px solid #e7967c;box-shadow:0 1px 4px rgba(0,0,0,.5);
}
#ziwei-dialog h2{
  margin:0;font:inherit;font-size:1.28em;letter-spacing:.12em;color:#ffe7b0;white-space:nowrap;
  text-shadow:0 0 16px rgba(255,204,92,.34),0 1px 0 #1c130a;
}
#ziwei-dialog .zw-date{
  color:#ebd8b2;letter-spacing:.06em;font-size:.88em;padding:.16em .6em;white-space:nowrap;
  background:linear-gradient(90deg,rgba(248,212,139,.12),rgba(248,212,139,.05));
  border:1px solid rgba(206,164,92,.42);
}
#ziwei-dialog footer{border-top:1px solid rgba(212,168,94,.38)}
#ziwei-dialog footer small{margin-right:auto;color:var(--zw-faint);display:flex;align-items:center;gap:.3em;flex-wrap:wrap;font-size:.86em}

/* —— 主体双栏：左卷命书 + 右盘十二宫 —— */
#ziwei-dialog .zw-content{
  display:grid;grid-template-columns:minmax(0,45fr) minmax(0,55fr);gap:.85em;
  flex:1;min-height:0;padding:.58em 0;position:relative;z-index:3;
}
#ziwei-dialog .zw-scroll{
  min-width:0;min-height:0;overflow-y:auto;overflow-x:hidden;padding:.55em .65em;
  touch-action:pan-y;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;
  background:
    radial-gradient(circle at 12% 8%,rgba(245,205,125,.07),transparent 45%),
    linear-gradient(180deg,rgba(33,28,23,.72),rgba(16,20,28,.76));
  border:1px solid rgba(186,146,84,.38);box-shadow:inset 0 0 26px rgba(0,0,0,.42);
  scrollbar-color:#a8844c #0e131d;scrollbar-width:thin;
}
#ziwei-dialog .zw-scroll button,#ziwei-dialog .zw-scroll input,#ziwei-dialog .zw-scroll select{touch-action:pan-y}
#ziwei-dialog .zw-scroll::-webkit-scrollbar{width:4px;background:#101620}
#ziwei-dialog .zw-scroll::-webkit-scrollbar-thumb{background:#b58f52}

/* —— 问命案几（输入/切换/生辰/摇签） —— */
#ziwei-dialog .zw-altar{
  background:rgba(12,16,23,.56);border:1px solid rgba(182,142,78,.32);
  padding:.48em .55em;margin-bottom:.55em;display:flex;flex-direction:column;gap:.42em;
}
#ziwei-dialog .zw-line{display:flex;align-items:center;gap:.45em}
#ziwei-dialog .zw-line label{color:var(--zw-gold);font-size:.9em;letter-spacing:.08em;flex:none}
#ziwei-dialog select,#ziwei-dialog input,#ziwei-dialog button{
  font:inherit;box-sizing:border-box;min-width:0;color:#f6e8c8;
  background:#121822;border:1px solid var(--zw-line);padding:.32em .52em;
  transition:border-color .16s,background .16s,box-shadow .16s,transform .12s;
}
#ziwei-dialog input{
  flex:1;user-select:text;-webkit-user-select:text;background:#0d121a;
  border-color:rgba(196,154,84,.52);color:#fff2d2;
}
#ziwei-dialog [readonly]{border-color:#3b454c;opacity:.88}
#ziwei-dialog select{
  appearance:none;-webkit-appearance:none;
  padding:.32em 1.45em .32em .45em;color-scheme:dark;
  background:#101620 url("${CARET_SVG}") right .42em center/10px 7px no-repeat;
}
#ziwei-dialog button{
  background:linear-gradient(180deg,#332f2b,#1c1e24);padding:.36em .82em;touch-action:manipulation;cursor:pointer;
}
#ziwei-dialog button:hover:not(:disabled){border-color:#ecc474;box-shadow:0 0 12px rgba(248,212,139,.18)}
#ziwei-dialog :focus-visible{outline:2px solid var(--zw-teal);outline-offset:-2px}
#ziwei-dialog .zw-owner{
  color:var(--zw-gold2);letter-spacing:.06em;padding:.3em .5em;margin-bottom:.48em;
  background:rgba(248,212,139,.07);border:1px solid rgba(196,154,84,.32);font-size:.92em;
}
#ziwei-dialog .zw-ways{display:grid;grid-template-columns:1fr 1fr;gap:.38em}
#ziwei-dialog .zw-ways button{font-size:.92em;letter-spacing:.06em;padding:.32em .5em}
#ziwei-dialog button[aria-pressed="true"]{
  border-color:#f5ce7c;color:#fff0c8;
  background:linear-gradient(180deg,#5f4827,#352717);
  box-shadow:inset 0 0 14px rgba(255,214,122,.24);
}
#ziwei-dialog .zw-fields{display:grid;grid-template-columns:25fr 18fr 19fr 38fr;gap:.32em}
#ziwei-dialog .zw-fields select{font-size:.88em}
#ziwei-dialog button[data-zw=reroll]{
  width:100%;color:#ffefc2;letter-spacing:.08em;padding:.42em .75em;
  background:linear-gradient(180deg,#28484a,#162a30);border:1px solid #6ec2b6;
  box-shadow:inset 0 0 16px rgba(126,238,218,.16);
}
#ziwei-dialog button[data-zw=confirm]{
  color:#241608;font-weight:bold;letter-spacing:.08em;
  background:linear-gradient(180deg,#ffeab4,#d49a45);border:1px solid #fff3c8;padding-inline:1.4em;
  box-shadow:0 0 18px rgba(248,202,102,.34);
}
#ziwei-dialog button:disabled{opacity:.45;cursor:default}
#ziwei-dialog button:active:not(:disabled){transform:translateY(1px);filter:brightness(1.15)}

/* —— 本命天格金匾（核心命格一眼尽览） —— */
#ziwei-dialog .zw-report{display:flex;flex-direction:column;gap:.48em}
#ziwei-dialog .zw-npc-note{
  color:#f5dcb0;border-left:2.5px solid var(--zw-accent);margin:0;padding:.3em .6em;
  background:linear-gradient(90deg,rgba(245,203,115,.14),rgba(18,24,34,.4));font-size:.9em;
}
#ziwei-dialog .zw-crest{
  position:relative;padding:.55em .65em;
  background:
    radial-gradient(circle at 92% 18%,var(--zw-aura),transparent 58%),
    linear-gradient(145deg,rgba(52,40,26,.68),rgba(20,25,34,.86));
  border:1px solid rgba(232,190,112,.48);
  box-shadow:inset 0 0 18px rgba(0,0,0,.36);
}
#ziwei-dialog .zw-fate{display:flex;align-items:center;gap:.45em;flex-wrap:wrap}
#ziwei-dialog .zw-badge{
  display:inline-flex;align-items:center;justify-content:center;width:1.65em;height:1.65em;flex:none;
  color:#1f1307;font-weight:bold;background:linear-gradient(160deg,#ffe6a6,var(--zw-accent));
  border:1px solid #fff3cc;box-shadow:0 0 10px var(--zw-aura);
}
#ziwei-dialog .zw-fate strong{font-size:1.16em;letter-spacing:.1em;color:#ffecb8;text-shadow:0 0 12px rgba(255,200,90,.28)}
#ziwei-dialog .zw-ju-pill{
  font-size:.84em;color:#9ef0de;padding:.06em .45em;
  background:rgba(46,118,112,.26);border:1px solid rgba(132,226,208,.42);
}
#ziwei-dialog .zw-fate em{margin-left:auto}
#ziwei-dialog em{
  color:#ffebd0;background:linear-gradient(160deg,#a62b22,#721a16);
  border:1px solid #e69278;outline:1px solid #480e0c;outline-offset:-2.5px;
  font-size:.82em;font-style:normal;padding:.05em .38em;border-radius:1.5px;letter-spacing:.06em;
}
#ziwei-dialog .zw-pat-title{
  margin:.36em 0 .24em;font-size:1.04em;color:#fff2ce;letter-spacing:.06em;display:flex;align-items:center;gap:.4em;flex-wrap:wrap;
}
#ziwei-dialog .zw-epi{
  font-size:.8em;color:#ffe29a;padding:.04em .38em;
  background:rgba(214,158,68,.2);border:1px solid rgba(242,196,108,.48);
}
#ziwei-dialog .zw-poem{
  color:#f2d8a8;border-left:2.5px solid var(--zw-accent);margin:.2em 0;padding:.22em .58em;
  background:linear-gradient(90deg,rgba(212,157,76,.13),transparent);font-size:.92em;line-height:1.48;
}
#ziwei-dialog .zw-hint{margin:.24em 0 0;color:#cbd8d6;font-size:.86em;line-height:1.45}

/* —— 命书分卷切换签（手机横屏免长滚，一键切换流派/四化/全览） —— */
#ziwei-dialog .zw-subtabs{display:grid;grid-template-columns:repeat(3,1fr);gap:.32em}
#ziwei-dialog .zw-subtabs button{
  padding:.26em .4em;font-size:.86em;letter-spacing:.06em;color:#d6c5a0;
  background:rgba(18,24,34,.75);border:1px solid rgba(164,128,72,.36);
}
#ziwei-dialog .zw-subtabs button.on{
  color:#ffecc0;border-color:#ecc271;
  background:linear-gradient(180deg,rgba(92,68,36,.85),rgba(48,36,22,.9));
  box-shadow:inset 0 0 10px rgba(255,212,118,.2);
}
#ziwei-dialog[data-tab="build"] .zw-sec-stars{display:none}
#ziwei-dialog[data-tab="stars"] .zw-sec-build{display:none}

#ziwei-dialog .zw-card{
  padding:.46em .58em;background:rgba(14,19,27,.58);
  border:1px solid rgba(172,136,78,.28);display:flex;flex-direction:column;gap:.34em;
}
#ziwei-dialog h4{
  color:var(--zw-gold);font:inherit;font-size:.92em;letter-spacing:.08em;margin:0;
  display:flex;gap:.42em;align-items:center;
}
#ziwei-dialog h4:before{content:"◈";font-size:.8em;color:var(--zw-accent)}
#ziwei-dialog h4:after{content:"";height:1px;background:linear-gradient(90deg,rgba(218,174,98,.55),transparent);flex:1}
#ziwei-dialog p,#ziwei-dialog .zw-row{margin:0;color:#d8deda;font-size:.88em;line-height:1.46}

/* 六道流派适配卡片矩阵 */
#ziwei-dialog .zw-fit{display:grid;grid-template-columns:repeat(3,1fr);gap:.3em;margin:.12em 0}
#ziwei-dialog .zw-fit-item{
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.08em;
  padding:.28em .2em;background:rgba(120,140,156,.08);border:1px solid rgba(154,170,180,.18);
  color:#b6c2c6;text-align:center;line-height:1.22;
}
#ziwei-dialog .zw-fit-item strong{font-weight:normal;font-size:.92em}
#ziwei-dialog .zw-fit-item small{font-size:.76em;opacity:.88}
#ziwei-dialog .zw-fit-item.zw-fit3{
  background:linear-gradient(180deg,rgba(202,140,42,.34),rgba(110,70,18,.28));
  border-color:rgba(250,210,118,.64);color:#ffe494;box-shadow:inset 0 0 10px rgba(255,214,114,.18);
}
#ziwei-dialog .zw-fit-item.zw-fit2{
  background:rgba(64,148,140,.18);border-color:rgba(136,226,210,.4);color:#a6f2e1;
}
#ziwei-dialog .zw-sihua-grid{display:grid;grid-template-columns:1fr 1fr;gap:.28em .5em}
#ziwei-dialog .zw-row{display:flex;gap:.48em;align-items:baseline}
#ziwei-dialog .zw-row b{flex:none;min-width:4.5em}
#ziwei-dialog b{font-weight:normal;color:var(--zw-teal)}

/* —— 右盘：十二宫紫微玄金星盘 + 三方四正星轨 —— */
#ziwei-dialog .zw-grid{
  display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:repeat(4,minmax(0,1fr));gap:2px;
  position:relative;align-self:stretch;padding:2px;
  background:linear-gradient(135deg,#c29852,#6b4e26 50%,#c29852);
  outline:1.5px solid #ecc67b;box-shadow:0 0 0 2.5px #0f131b,0 0 28px rgba(0,0,0,.65);
  width:100%;height:100%;min-width:0;min-height:0;
}
#ziwei-dialog .zw-house{
  position:relative;display:flex;flex-direction:column;justify-content:space-between;gap:.18em;
  padding:.32em .44em;line-height:1.2;text-align:left;color:#f5edd2;border:0;overflow:hidden;
  background:
    radial-gradient(circle at 86% 14%,rgba(248,214,136,.07),transparent 44%),
    linear-gradient(155deg,#1f2b36 0%,#121a26 64%,#0e141e 100%);
  box-shadow:inset 0 0 0 1px rgba(210,174,106,.16);
}
#ziwei-dialog .zw-house:hover{
  background:linear-gradient(155deg,#283947 0%,#162332 64%,#121b28 100%);
  box-shadow:inset 0 0 0 1px rgba(248,212,139,.5);
}
#ziwei-dialog .zw-house.zw-ming{
  background:
    radial-gradient(circle at 84% 18%,rgba(255,212,112,.28),transparent 55%),
    linear-gradient(148deg,#5f4122 0%,#311f16 60%,#201410 100%);
  box-shadow:inset 0 0 0 1.5px #f6cc74,inset 0 0 16px rgba(255,204,96,.24);
}
#ziwei-dialog .zw-house.zw-shen{
  box-shadow:inset 0 0 0 1.5px #9be6d2,inset 0 0 12px rgba(132,232,210,.18);
}
#ziwei-dialog .zw-house.zw-ming.zw-shen{
  box-shadow:inset 0 0 0 2px #ffe28c,inset 0 0 18px rgba(255,210,108,.34);
}
#ziwei-dialog .zw-house.zw-tri{
  box-shadow:inset 0 0 0 1.2px rgba(245,203,115,.52),inset 0 0 12px rgba(245,196,98,.12);
}
#ziwei-dialog .zw-house.zw-opp{
  box-shadow:inset 0 0 0 1.5px rgba(138,218,255,.74),inset 0 0 14px rgba(118,196,255,.18);
}
#ziwei-dialog .zw-house[aria-pressed=true]{
  background:
    radial-gradient(circle at 50% 25%,rgba(255,218,128,.24),transparent 64%),
    linear-gradient(152deg,#3c3324 0%,#1f2430 66%,#151a24 100%);
  box-shadow:inset 0 0 0 2px #ffe59c,inset 0 0 20px rgba(255,216,120,.36);
}
#ziwei-dialog .zw-pn{
  display:flex;align-items:center;gap:.22em;font-size:.86em;
  border-bottom:1px solid rgba(208,176,112,.15);padding-bottom:.12em;
}
#ziwei-dialog .zw-pn b{color:#dec694;letter-spacing:.04em}
#ziwei-dialog .zw-ming .zw-pn b{color:#ffeca8;font-weight:bold;text-shadow:0 0 8px rgba(255,212,110,.45)}
#ziwei-dialog .zw-shen-tag{
  font-size:.78em;color:#0e2622;background:#8fe6cf;padding:0 .24em;border-radius:1px;line-height:1.25;
}
#ziwei-dialog .zw-rel-tag{
  font-size:.74em;padding:0 .22em;border-radius:1px;line-height:1.25;display:none;
}
#ziwei-dialog .zw-house.zw-opp .zw-rel-tag{display:inline-block;color:#bfeaff;background:rgba(42,118,168,.55);border:1px solid rgba(138,216,255,.5)}
#ziwei-dialog .zw-house.zw-tri .zw-rel-tag{display:inline-block;color:#ffe6a6;background:rgba(146,102,34,.48);border:1px solid rgba(242,198,106,.45)}
#ziwei-dialog .zw-pn small{margin-left:auto;color:#c5ae7e;font-size:.86em}
#ziwei-dialog .zw-stars{
  font-size:1.02em;color:#fff6d8;letter-spacing:.02em;text-shadow:0 1px 2px rgba(0,0,0,.7);
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
}
#ziwei-dialog .zw-borrow{font-size:.9em;color:#b5cde2}
#ziwei-dialog .zw-foot{display:flex;align-items:center;min-height:1.2em;color:#a8bcc4;gap:.14em}
#ziwei-dialog .zw-foot small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:.8em}

/* 四化【禄/权/科/忌】古风方印 */
#ziwei-dialog i{
  display:inline-flex;align-items:center;justify-content:center;
  font-style:normal;font-size:.8em;line-height:1.1;
  min-width:1.34em;height:1.34em;padding:0 .1em;margin-right:.16em;
  border-radius:2px;border:1px solid;outline:1px solid rgba(0,0,0,.36);outline-offset:-2px;
  box-shadow:0 1px 3px rgba(0,0,0,.45);
}
#ziwei-dialog .zw-h0{color:#8ff8c4;background:linear-gradient(155deg,#194d38,#0f3023);border-color:#5ed69c}
#ziwei-dialog .zw-h1{color:#e2b6ff;background:linear-gradient(155deg,#452269,#27133e);border-color:#b87ff0}
#ziwei-dialog .zw-h2{color:#96dcff;background:linear-gradient(155deg,#183f66,#0e2540);border-color:#66b8f0}
#ziwei-dialog .zw-h3{color:#ff9e8c;background:linear-gradient(155deg,#6e1e1c,#421010);border-color:#e66452}

/* —— 中宫天心罗盘 + 三方四正动态星轨 SVG —— */
#ziwei-dialog .zw-center{
  grid-area:2 / 2 / 4 / 4;overflow:hidden;touch-action:pan-y;position:relative;display:flex;flex-direction:column;
  align-items:center;text-align:center;justify-content:center;padding:.5em;isolation:isolate;color:#dce4df;
  background:radial-gradient(circle at 50% 50%,rgba(46,66,80,.68) 0%,rgba(17,23,34,.95) 65%,rgba(12,15,22,.99) 100%);
  box-shadow:inset 0 0 0 1px rgba(232,192,114,.34),inset 0 0 30px rgba(0,0,0,.62);
}
#ziwei-dialog .zw-wheel{
  position:absolute;pointer-events:none;width:88%;aspect-ratio:1;z-index:0;
  background:url("${WHEEL_SVG}") center/contain no-repeat;
  opacity:.82;animation:zw-astro-spin 46s linear infinite;
}
#ziwei-dialog .zw-rays{
  position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;
}
#ziwei-dialog .zw-reading{
  display:flex;flex-direction:column;align-items:center;gap:.24em;max-width:92%;
  padding:.42em .68em;position:relative;z-index:2;
  background:radial-gradient(ellipse at 50% 50%,rgba(14,19,28,.86) 40%,rgba(14,19,28,.52) 100%);
  border:1px solid rgba(232,192,114,.26);border-radius:2px;
}
#ziwei-dialog .zw-c-head{
  font-size:.86em;color:var(--zw-gold2);letter-spacing:.08em;
  padding:.05em .48em;background:rgba(248,212,139,.1);border:1px solid rgba(212,172,98,.32);
}
#ziwei-dialog .zw-center strong{
  font:inherit;font-size:1.28em;color:#ffe8a8;letter-spacing:.06em;
  text-shadow:0 0 14px rgba(250,188,92,.5);
}
#ziwei-dialog .zw-c-aux{font-size:.84em;color:#bed0d6}
#ziwei-dialog .zw-c-rel{font-size:.78em;color:var(--zw-faint);letter-spacing:.04em}

/* 摇签仪式动画 */
#ziwei-dialog.zw-casting .zw-wheel{animation:zw-wheel-cast .56s cubic-bezier(.18,.86,.26,1) both}
#ziwei-dialog.zw-casting button[data-zw=reroll],
#ziwei-dialog.zw-casting button[data-zw=roll]{animation:zw-shake .44s ease-in-out}
#ziwei-dialog.zw-casting .zw-house{animation:zw-star-flash .52s ease-out both}
#ziwei-dialog.zw-casting .zw-center{animation:zw-center-glow .52s ease-out both}
@keyframes zw-astro-spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
@keyframes zw-wheel-cast{0%{transform:rotate(0deg) scale(.86);opacity:1;filter:brightness(1.8)}55%{transform:rotate(210deg) scale(1.05);opacity:1}100%{transform:rotate(360deg) scale(1);opacity:.82}}
@keyframes zw-shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-4px) rotate(-1.5deg)}40%{transform:translateX(4px) rotate(1.5deg)}60%{transform:translateX(-3px) rotate(-1deg)}80%{transform:translateX(3px) rotate(1deg)}}
@keyframes zw-star-flash{0%{filter:brightness(1.48)}45%{filter:brightness(1.16)}100%{filter:brightness(1)}}
@keyframes zw-center-glow{0%{box-shadow:inset 0 0 0 2px #ffe69a,inset 0 0 46px rgba(255,214,112,.45)}100%{box-shadow:inset 0 0 0 1px rgba(232,192,114,.34),inset 0 0 30px rgba(0,0,0,.62)}}

/* 仅在左卷独立滚动时贴底收暗；滚到底后渐变落在末行下方，不截字、不接收触摸。 */
@media (orientation:landscape) and (min-height:316px) and (min-width:481px){
  #ziwei-dialog .zw-scroll::after{
    content:"";display:block;position:sticky;bottom:0;height:1.3em;pointer-events:none;
    background:linear-gradient(transparent,rgba(12,16,24,.8));
  }
}
/* —— 手机横屏高密度舒适排布（320px~520px 高度下左右双栏一屏尽览） —— */
@media (orientation:landscape) and (max-height:520px){
  #ziwei-dialog{
    font-size:clamp(11.5px,2.9vh,13.5px);
    padding:calc(var(--st) + 3px) calc(var(--sr) + 8px) calc(var(--sb) + 3px) calc(var(--sl) + 8px);
  }
  #ziwei-dialog .zw-frame{width:100%;height:100%;padding:0 .72em}
  #ziwei-dialog header,#ziwei-dialog footer{padding:.26em .1em}
  #ziwei-dialog h2{font-size:1.12em}
  #ziwei-dialog .zw-content{padding:.34em 0;gap:.6em;grid-template-columns:minmax(0,46fr) minmax(0,54fr)}
  #ziwei-dialog .zw-scroll{padding:.4em .48em}
  #ziwei-dialog .zw-altar{padding:.34em .42em;margin-bottom:.38em;gap:.28em}
  #ziwei-dialog select,#ziwei-dialog input,#ziwei-dialog button{padding:.22em .44em}
  #ziwei-dialog .zw-crest{padding:.38em .48em}
  #ziwei-dialog .zw-poem{padding:.14em .46em;margin:.14em 0}
  #ziwei-dialog .zw-house{padding:.2em .32em;gap:.08em}
  #ziwei-dialog .zw-pn{padding-bottom:.06em;font-size:.82em}
  #ziwei-dialog .zw-stars{font-size:.94em}
  #ziwei-dialog .zw-foot{min-height:1.05em}
  #ziwei-dialog .zw-center{padding:.24em}
  #ziwei-dialog .zw-reading{padding:.26em .46em;gap:.12em}
  #ziwei-dialog .zw-center strong{font-size:1.12em}
}
@media (max-width:680px) and (orientation:landscape){
  #ziwei-dialog .zw-fields{grid-template-columns:1fr 1fr}
  #ziwei-dialog .zw-sihua-grid{grid-template-columns:1fr}
}
@media (max-height:315px) and (orientation:landscape){
  #ziwei-dialog .zw-content{overflow-y:auto;touch-action:pan-y}
  #ziwei-dialog .zw-grid{height:256px;align-self:start}
  #ziwei-dialog .zw-scroll{overflow:visible}
}
/* 竖屏窄屏回退兼容 */
@media (orientation:portrait), (max-width:480px){
  #ziwei-dialog{font-size:13.5px}
  #ziwei-dialog .zw-frame{padding:0 .58em}
  #ziwei-dialog header{gap:.2em;flex-wrap:wrap}
  #ziwei-dialog h2{font-size:1.14em}
  #ziwei-dialog .zw-content{display:flex;flex-direction:column;overflow-y:auto;touch-action:pan-y}
  #ziwei-dialog .zw-scroll{overflow:visible;flex:none}
  #ziwei-dialog .zw-grid{flex:none;height:min(92vw,460px);font-size:clamp(11px,3.2vw,15px)}
  #ziwei-dialog footer small{font-size:0}
  #ziwei-dialog footer small i{font-size:11px}
}
@media (prefers-reduced-motion:reduce){
  #ziwei-dialog .zw-wheel,#ziwei-dialog.zw-casting *{animation:none!important}
}
`;
