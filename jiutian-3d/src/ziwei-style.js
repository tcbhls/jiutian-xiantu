// 横屏为左书右盘，窄屏合为一卷纵向滚动；宣纸玄金星图质感、四化朱绿紫蓝小方印、命身宫鎏金边框与摇签动画仪式感。
const WHEEL_SVG = "data:image/svg+xml;utf8," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">` +
  `<circle cx="120" cy="120" r="112" fill="none" stroke="#e4bc68" stroke-opacity=".34" stroke-width="1.4"/>` +
  `<circle cx="120" cy="120" r="102" fill="none" stroke="#e4bc68" stroke-opacity=".22" stroke-width="1" stroke-dasharray="3 4"/>` +
  `<circle cx="120" cy="120" r="82" fill="none" stroke="#8ad9d0" stroke-opacity=".2" stroke-width="1.1"/>` +
  `<circle cx="120" cy="120" r="56" fill="none" stroke="#e4bc68" stroke-opacity=".18" stroke-width="1" stroke-dasharray="6 5"/>` +
  `<polygon points="120,16 194,46 224,120 194,194 120,224 46,194 16,120 46,46" fill="none" stroke="#e4bc68" stroke-opacity=".22" stroke-width="1"/>` +
  `<polygon points="120,26 186,54 214,120 186,186 120,214 54,186 26,120 54,54" fill="none" stroke="#f5d58c" stroke-opacity=".15" stroke-width="1" transform="rotate(22.5 120 120)"/>` +
  `<g stroke="#e4bc68" stroke-opacity=".2" stroke-width=".9">` +
  `<line x1="120" y1="8" x2="120" y2="232"/><line x1="8" y1="120" x2="232" y2="120"/>` +
  `<line x1="40" y1="40" x2="200" y2="200"/><line x1="200" y1="40" x2="40" y2="200"/>` +
  `</g>` +
  `<g fill="#ffe8a8" fill-opacity=".42">` +
  `<circle cx="120" cy="16" r="2.2"/><circle cx="194" cy="46" r="1.8"/><circle cx="224" cy="120" r="2.2"/><circle cx="194" cy="194" r="1.8"/>` +
  `<circle cx="120" cy="224" r="2.2"/><circle cx="46" cy="194" r="1.8"/><circle cx="16" cy="120" r="2.2"/><circle cx="46" cy="46" r="1.8"/>` +
  `</g></svg>`
);

export const ZIWEI_STYLE = `
#ziwei-dialog{
  --zw-gold:#f8d48b;--zw-gold2:#ffdca0;--zw-faint:#cbb685;--zw-line:#947240;--zw-teal:#9ee0d0;
  position:fixed;inset:0;z-index:1500;display:flex;align-items:center;justify-content:center;
  background:
    radial-gradient(ellipse at 62% 28%,rgba(34,54,74,.74),rgba(10,9,16,.96) 78%),
    radial-gradient(circle at 22% 76%,rgba(86,58,28,.24),transparent 52%);
  outline:none;touch-action:pan-y;
  padding:calc(var(--st) + 7px) calc(var(--sr) + 10px) calc(var(--sb) + 7px) calc(var(--sl) + 10px);
  color:#f5ebd4;font-size:clamp(13px,1.6vw,17px);line-height:1.45;
}
#ziwei-dialog [hidden]{display:none!important}
#ziwei-dialog .zw-frame{
  position:relative;overflow:hidden;display:flex;flex-direction:column;
  width:min(1080px,100%);height:min(760px,100%);padding:0 1.15em;
  background:
    repeating-linear-gradient(0deg,rgba(246,225,178,.018) 0 1px,transparent 1px 4px),
    repeating-linear-gradient(90deg,rgba(246,225,178,.015) 0 1px,transparent 1px 5px),
    radial-gradient(ellipse at 72% 45%,rgba(54,44,28,.45),transparent 58%),
    linear-gradient(132deg,#1c2328 0%,#121722 52%,#1c191f 100%);
  border:1.5px solid #ecc67b;
  box-shadow:0 0 0 3px #101219,0 0 0 4.5px #856538,inset 0 0 54px rgba(8,9,14,.82),0 14px 72px rgba(0,0,0,.78);
}
/* 四角古风鎏金回纹角饰 */
#ziwei-dialog .zw-frame:before,#ziwei-dialog .zw-frame:after{
  content:"";position:absolute;inset:6px;pointer-events:none;z-index:2;
  background:
    linear-gradient(#f5cf82,#f5cf82) top left/18px 2px,
    linear-gradient(#f5cf82,#f5cf82) top left/2px 18px,
    linear-gradient(#f5cf82,#f5cf82) top right/18px 2px,
    linear-gradient(#f5cf82,#f5cf82) top right/2px 18px,
    linear-gradient(#f5cf82,#f5cf82) bottom left/18px 2px,
    linear-gradient(#f5cf82,#f5cf82) bottom left/2px 18px,
    linear-gradient(#f5cf82,#f5cf82) bottom right/18px 2px,
    linear-gradient(#f5cf82,#f5cf82) bottom right/2px 18px;
  background-repeat:no-repeat;opacity:.82;
}
#ziwei-dialog .zw-frame:after{
  inset:10px;opacity:.34;border:1px solid #d2aa62;background:none;
}
#ziwei-dialog header,#ziwei-dialog footer,#ziwei-dialog .zw-line,#ziwei-dialog .zw-pn,#ziwei-dialog .zw-fate{display:flex;align-items:center;gap:.55em}
#ziwei-dialog header,#ziwei-dialog footer{color:var(--zw-gold);padding:.68em 0;flex:none;position:relative;z-index:3}
#ziwei-dialog header{justify-content:space-between;border-bottom:1px solid rgba(212,168,94,.42)}
#ziwei-dialog h2{margin:0;font:inherit;font-size:1.44em;letter-spacing:.12em;color:#ffe6ab;text-shadow:0 0 18px rgba(255,204,92,.36),0 1px 0 #1c130a}
#ziwei-dialog h2:before{content:"✦";margin-right:.45em;color:#ffd575}
#ziwei-dialog .zw-date{color:#e5d2ab;letter-spacing:.07em;font-size:.94em;padding:.15em .55em;background:rgba(248,212,139,.08);border:1px solid rgba(196,154,84,.36)}
#ziwei-dialog footer{border-top:1px solid rgba(212,168,94,.42)}
#ziwei-dialog footer small{margin-right:auto;color:var(--zw-faint);display:flex;align-items:center;gap:.25em;flex-wrap:wrap}
#ziwei-dialog .zw-content{display:grid;grid-template-columns:43fr 57fr;gap:1.05em;flex:1;min-height:0;padding:.82em 0;position:relative;z-index:3}
/* 左卷：微宣纸玄墨命书区 */
#ziwei-dialog .zw-scroll{
  min-width:0;overflow:auto;padding:.55em .7em .55em .65em;touch-action:pan-y;overscroll-behavior:contain;
  background:linear-gradient(180deg,rgba(36,30,24,.56),rgba(18,22,30,.58));
  border:1px solid rgba(176,138,78,.32);box-shadow:inset 0 0 24px rgba(0,0,0,.35);
  scrollbar-color:#a8844c #0e131d;scrollbar-width:thin;
}
#ziwei-dialog .zw-scroll::-webkit-scrollbar,#ziwei-dialog .zw-content::-webkit-scrollbar{width:4px;background:#101620}
#ziwei-dialog .zw-scroll::-webkit-scrollbar-thumb,#ziwei-dialog .zw-content::-webkit-scrollbar-thumb{background:#a8844c}
#ziwei-dialog select,#ziwei-dialog input,#ziwei-dialog button{
  font:inherit;box-sizing:border-box;min-width:0;color:#f6e7c4;
  background:#121822;border:1px solid var(--zw-line);padding:.37em .55em;transition:border-color .18s,background .18s,box-shadow .18s,transform .14s;
}
#ziwei-dialog button{background:linear-gradient(#34312d,#1e1f24);padding:.38em .85em;touch-action:pan-y;cursor:pointer}
#ziwei-dialog button:hover:not(:disabled){border-color:#e5bd70;box-shadow:0 0 12px rgba(248,212,139,.18)}
#ziwei-dialog input{flex:1;user-select:text;-webkit-user-select:text;background:#0f151f}
#ziwei-dialog [readonly]{border-color:#394449;opacity:.88}
#ziwei-dialog :focus-visible{outline:2px solid var(--zw-teal);outline-offset:-2px}
#ziwei-dialog select{padding:.35em .18em;background:#101620;color-scheme:dark}
#ziwei-dialog .zw-owner{color:var(--zw-gold2);letter-spacing:.08em;padding-bottom:.35em;border-bottom:1px dashed rgba(196,154,84,.34)}
#ziwei-dialog .zw-fields,#ziwei-dialog .zw-ways,#ziwei-dialog .zw-fit{display:grid;gap:.36em}
#ziwei-dialog .zw-fields{grid-template-columns:26fr 20fr 20fr 34fr}
#ziwei-dialog .zw-ways{grid-template-columns:1fr 1fr;margin:.58em 0}
#ziwei-dialog button[aria-pressed="true"]{
  border-color:#f2cb79;color:#ffebc0;
  background:linear-gradient(180deg,#5b4628,#36291a);
  box-shadow:inset 0 0 12px rgba(255,214,122,.22);
}
#ziwei-dialog button[data-zw=reroll]{
  width:100%;color:#ffe9b0;letter-spacing:.08em;
  background:linear-gradient(180deg,#2a4446,#182b30);border:1px solid #68b8ae;
  box-shadow:inset 0 0 14px rgba(126,238,218,.15);
}
#ziwei-dialog button[data-zw=reroll]:before{content:"🎋 ";font-style:normal}
#ziwei-dialog button[data-zw=confirm]{
  color:#26180a;font-weight:bold;letter-spacing:.08em;
  background:linear-gradient(180deg,#ffe8ad,#d49c48);border:1px solid #fff0be;padding-inline:1.55em;
  box-shadow:0 0 18px rgba(248,202,102,.32);
}
#ziwei-dialog button:disabled{opacity:.46;cursor:default}
#ziwei-dialog button:active:not(:disabled){transform:translateY(1px);filter:brightness(1.18)}
#ziwei-dialog .zw-report{padding:.72em 0 .25em}
#ziwei-dialog .zw-fate{
  color:var(--zw-gold);border-top:1px solid rgba(204,160,86,.45);padding-top:.62em;
}
#ziwei-dialog .zw-fate strong{font-size:1.26em;letter-spacing:.1em;color:#ffebb8;text-shadow:0 0 14px rgba(255,200,90,.28)}
#ziwei-dialog .zw-fate em{margin-left:auto}
#ziwei-dialog em{
  color:#ffebd0;background:linear-gradient(160deg,#a62b22,#721a16);
  border:1px solid #e69278;outline:1px solid #480e0c;outline-offset:-2.5px;
  font-size:.86em;font-style:normal;padding:.05em .34em;border-radius:1.5px;letter-spacing:.06em;
}
#ziwei-dialog h3,#ziwei-dialog h4{color:#ffefc6;font:inherit;letter-spacing:.08em;margin:.4em 0}
#ziwei-dialog h4{color:var(--zw-gold);margin-top:.88em;display:flex;gap:.5em;align-items:center}
#ziwei-dialog h4:before{content:"◈";font-size:.82em;color:#e4b662}
#ziwei-dialog h4:after{content:"";height:1px;background:linear-gradient(90deg,rgba(218,174,98,.68),transparent);flex:1}
#ziwei-dialog blockquote{
  color:#f0d4a4;border-left:2.5px solid #d49d4c;margin:.42em 0;padding:.24em .65em;
  background:linear-gradient(90deg,rgba(212,157,76,.12),transparent);
}
#ziwei-dialog p,#ziwei-dialog .zw-row{margin:.32em 0;color:#d8deda;line-height:1.55}
#ziwei-dialog .zw-fit{grid-template-columns:repeat(3,1fr);margin:.6em 0;gap:.26em}
#ziwei-dialog .zw-fit span{
  background:rgba(128,148,162,.1);border:1px solid rgba(154,170,180,.18);
  text-align:center;padding:.3em 0;color:#b8c4c8;
}
#ziwei-dialog .zw-fit .zw-fit3{
  background:linear-gradient(180deg,rgba(196,136,42,.34),rgba(116,74,20,.26));
  border-color:rgba(248,208,118,.58);color:#ffe28a;box-shadow:inset 0 0 10px rgba(255,214,114,.16);
}
#ziwei-dialog .zw-fit .zw-fit2{
  background:rgba(70,152,144,.16);border-color:rgba(138,224,208,.36);color:#a4f0df;
}
#ziwei-dialog .zw-row{display:flex;gap:.6em;align-items:baseline}
#ziwei-dialog .zw-row b{flex:none;min-width:4.6em}
#ziwei-dialog b{font-weight:normal;color:var(--zw-teal)}

/* 右盘：玄金十二宫紫微方盘 */
#ziwei-dialog .zw-grid{
  display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:repeat(4,minmax(0,1fr));gap:2px;
  position:relative;align-self:center;padding:2px;
  background:linear-gradient(135deg,#b58e4c,#6e5128 50%,#b58e4c);
  outline:1.5px solid #ecc67b;box-shadow:0 0 0 3px #10141c,0 0 28px rgba(0,0,0,.62);
  width:100%;height:100%;max-height:576px;min-width:0;min-height:0;
}
#ziwei-dialog .zw-house{
  position:relative;display:flex;flex-direction:column;justify-content:space-between;gap:.34em;
  padding:.36em .52em;line-height:1.24;text-align:left;color:#f5edd2;border:0;
  background:
    radial-gradient(circle at 86% 14%,rgba(248,214,136,.07),transparent 42%),
    linear-gradient(152deg,#202c36 0%,#121a26 62%,#0f1520 100%);
  box-shadow:inset 0 0 0 1px rgba(210,174,106,.16);
}
#ziwei-dialog .zw-house:hover{
  background:linear-gradient(152deg,#283945 0%,#162230 62%,#131c29 100%);
  box-shadow:inset 0 0 0 1px rgba(248,212,139,.48);
}
/* 命宫鎏金尊荣边框与云霞底 */
#ziwei-dialog .zw-house.zw-ming{
  background:
    radial-gradient(circle at 82% 18%,rgba(255,212,112,.26),transparent 54%),
    linear-gradient(148deg,#624424 0%,#332118 58%,#221512 100%);
  box-shadow:inset 0 0 0 1.5px #f5cb73,inset 0 0 16px rgba(255,204,96,.24);
}
/* 身宫玄玉鎏金边框 */
#ziwei-dialog .zw-house.zw-shen{
  box-shadow:inset 0 0 0 1.5px #9be6d2,inset 0 0 14px rgba(132,232,210,.18);
}
#ziwei-dialog .zw-house.zw-ming.zw-shen{
  box-shadow:inset 0 0 0 2px #ffe08a,inset 0 0 18px rgba(255,210,108,.34);
}
/* 对宫呼应虚线星辉 */
#ziwei-dialog .zw-house.zw-opp{
  box-shadow:inset 0 0 0 1.5px rgba(146,214,255,.68),inset 0 0 14px rgba(126,196,255,.16);
}
#ziwei-dialog .zw-house[aria-pressed=true]{
  box-shadow:inset 0 0 0 2px #ffe294,inset 0 0 20px rgba(255,214,116,.36);
}
#ziwei-dialog .zw-pn{gap:.22em;font-size:.9em;border-bottom:1px solid rgba(208,176,112,.16);padding-bottom:.16em}
#ziwei-dialog .zw-pn b{color:#dcc492;letter-spacing:.05em}
#ziwei-dialog .zw-ming .zw-pn b{color:#ffeaa8;text-shadow:0 0 8px rgba(255,212,110,.45)}
#ziwei-dialog .zw-pn small{margin-left:auto;color:#cbb482;font-size:.9em;letter-spacing:.04em}
#ziwei-dialog .zw-stars{font-size:1.08em;color:#fff6d6;letter-spacing:.02em;text-shadow:0 1px 2px rgba(0,0,0,.65)}
#ziwei-dialog .zw-borrow{font-size:.95em;color:#b4cbe0}
#ziwei-dialog .zw-foot{display:flex;align-items:center;min-height:1.28em;color:#a9bcc4;gap:.16em}
#ziwei-dialog .zw-foot small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:.86em}

/* 四化【禄/权/科/忌】古风绿紫蓝朱小方印 */
#ziwei-dialog i{
  display:inline-flex;align-items:center;justify-content:center;
  font-style:normal;font-size:.84em;line-height:1.15;
  min-width:1.38em;height:1.38em;padding:0 .12em;margin-right:.2em;
  border-radius:2px;border:1px solid;outline:1px solid rgba(0,0,0,.38);outline-offset:-2px;
  box-shadow:0 1px 3px rgba(0,0,0,.45),inset 0 0 6px rgba(255,255,255,.08);
}
#ziwei-dialog .zw-h0{color:#8ff8c4;background:linear-gradient(155deg,#194d38,#0f3023);border-color:#5ed69c}
#ziwei-dialog .zw-h1{color:#e2b6ff;background:linear-gradient(155deg,#452269,#27133e);border-color:#b87ff0}
#ziwei-dialog .zw-h2{color:#96dcff;background:linear-gradient(155deg,#183f66,#0e2540);border-color:#66b8f0}
#ziwei-dialog .zw-h3{color:#ff9e8c;background:linear-gradient(155deg,#6e1e1c,#421010);border-color:#e66452}

/* 中宫紫微星图罗盘 */
#ziwei-dialog .zw-center{
  grid-area:2 / 2 / 4 / 4;overflow:hidden;touch-action:pan-y;position:relative;display:flex;flex-direction:column;
  align-items:center;text-align:center;justify-content:center;gap:.38em;padding:.65em;isolation:isolate;color:#dce4df;
  background:
    radial-gradient(circle at 50% 48%,rgba(54,76,88,.68) 0%,rgba(19,26,38,.94) 64%,rgba(14,17,24,.98) 100%);
  box-shadow:inset 0 0 0 1px rgba(232,192,114,.32),inset 0 0 32px rgba(0,0,0,.58);
}
#ziwei-dialog .zw-reading{display:flex;flex-direction:column;gap:inherit;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;scrollbar-width:thin;position:relative;z-index:2}
#ziwei-dialog .zw-center strong{font:inherit;font-size:1.42em;color:#ffe6a4;letter-spacing:.05em;text-shadow:0 0 14px rgba(250,188,92,.48)}
#ziwei-dialog .zw-center small{color:var(--zw-faint);letter-spacing:.05em}
#ziwei-dialog .zw-wheel{
  position:absolute;pointer-events:none;width:90%;aspect-ratio:1;z-index:0;
  background:url("${WHEEL_SVG}") center/contain no-repeat;
  opacity:.85;animation:zw-astro-spin 42s linear infinite;
}

/* 摇签动画仪式感：竹签震颤 + 罗盘疾旋 + 十二宫星光涟漪 */
#ziwei-dialog.zw-casting .zw-wheel{animation:zw-wheel-cast .56s cubic-bezier(.18,.86,.26,1) both}
#ziwei-dialog.zw-casting button[data-zw=reroll],
#ziwei-dialog.zw-casting button[data-zw=roll]{animation:zw-shake .44s ease-in-out}
#ziwei-dialog.zw-casting .zw-house{animation:zw-star-flash .52s ease-out both}
#ziwei-dialog.zw-casting .zw-center{animation:zw-center-glow .52s ease-out both}
@keyframes zw-astro-spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
@keyframes zw-wheel-cast{0%{transform:rotate(0deg) scale(.86);opacity:1;filter:brightness(1.8)}55%{transform:rotate(210deg) scale(1.06);opacity:1}100%{transform:rotate(360deg) scale(1);opacity:.85}}
@keyframes zw-shake{0%,100%{transform:translateX(0)}18%{transform:translateX(-4px) rotate(-1.5deg)}38%{transform:translateX(4px) rotate(1.5deg)}58%{transform:translateX(-3px) rotate(-1deg)}78%{transform:translateX(3px) rotate(1deg)}}
@keyframes zw-star-flash{0%{filter:brightness(1.48)}45%{filter:brightness(1.16)}100%{filter:brightness(1)}}
@keyframes zw-center-glow{0%{box-shadow:inset 0 0 0 2px #ffe69a,inset 0 0 46px rgba(255,214,112,.45)}100%{box-shadow:inset 0 0 0 1px rgba(232,192,114,.32),inset 0 0 32px rgba(0,0,0,.58)}}

@media (max-height:510px){
  #ziwei-dialog{font-size:13px}
  #ziwei-dialog header,#ziwei-dialog footer{padding:.3em 0}
  #ziwei-dialog .zw-content{padding:.47em 0;gap:.65em}
  #ziwei-dialog .zw-house{gap:.22em}
  #ziwei-dialog .zw-center{gap:.14em;padding:.25em;line-height:1.32}
  #ziwei-dialog .zw-center strong{font-size:1.23em}
  #ziwei-dialog .zw-report{padding-top:.45em}
}
@media (max-width:705px) and (orientation:landscape){
  #ziwei-dialog{font-size:12px}
  #ziwei-dialog .zw-house{padding:.25em;gap:.12em}
  #ziwei-dialog .zw-center{font-size:11px;line-height:1.2}
  #ziwei-dialog .zw-center strong{font-size:1.1em}
  #ziwei-dialog .zw-fields{grid-template-columns:1fr 1fr}
  #ziwei-dialog .zw-fit{grid-template-columns:1fr 1fr}
}
@media (max-height:315px) and (orientation:landscape){
  #ziwei-dialog .zw-content{overflow-y:auto;touch-action:pan-y}
  #ziwei-dialog .zw-grid{height:259px;align-self:start}
  #ziwei-dialog .zw-scroll{overflow:visible}
}
@media (orientation:portrait), (max-width:540px) {
  #ziwei-dialog{font-size:14px}
  #ziwei-dialog .zw-frame{padding:0 .58em}
  #ziwei-dialog header{gap:.2em;flex-direction:column}
  #ziwei-dialog h2{font-size:1.18em}
  #ziwei-dialog .zw-content{display:flex;flex-direction:column;overflow:auto;touch-action:pan-y}
  #ziwei-dialog .zw-scroll{display:contents}
  #ziwei-dialog .zw-grid{order:2;flex:none;height:min(92vw,520px);font-size:clamp(11px,3.35vw,16px)}
  #ziwei-dialog .zw-report{order:3;padding-top:0}
  #ziwei-dialog .zw-ways{margin:0}
  #ziwei-dialog .zw-house{padding:.25em;gap:.28em}
  #ziwei-dialog .zw-center{gap:.22em}
  #ziwei-dialog .zw-center strong{font-size:1.16em}
  #ziwei-dialog .zw-fields{grid-template-columns:27fr 19fr 19fr 35fr}
  #ziwei-dialog .zw-fields select{font-size:12px}
  #ziwei-dialog footer small{font-size:0}
  #ziwei-dialog footer small i{font-size:11px}
}
@media (max-width:360px){#ziwei-dialog footer small i{display:none}}
@media (prefers-reduced-motion:reduce){
  #ziwei-dialog .zw-wheel,#ziwei-dialog.zw-casting *{animation:none!important}
}
`;
