// 横屏为左书右盘，窄屏合为一卷纵向滚动；键盘弹出时不截断底栏。
export const ZIWEI_STYLE=`
#ziwei-dialog{
  --zw-gold:#f8d48b;--zw-faint:#cbb685;--zw-line:#87683e;--zw-teal:#9ee0d0;
  position:fixed;inset:0;z-index:1500;display:flex;align-items:center;justify-content:center;
  background:radial-gradient(ellipse at 60% 32%,#213b49ab,#0f0d11f2 80%);outline:none;touch-action:pan-y;
  padding:calc(var(--st) + 7px) calc(var(--sr) + 10px) calc(var(--sb) + 7px) calc(var(--sl) + 10px);
  color:#f5e9cf;font-size:clamp(13px,1.6vw,17px);line-height:1.45;
}
#ziwei-dialog [hidden]{display:none!important}
#ziwei-dialog .zw-frame{
  overflow:hidden;display:flex;flex-direction:column;
  width:min(1060px,100%);height:min(746px,100%);padding:0 1.05em;
  background:linear-gradient(127deg,#1c2628,#101823 58%,#1c222a);border:1px solid #e7c278;
  box-shadow:0 0 0 3px #10131b,0 0 0 4px #725737,inset 0 0 48px #090b12,0 8px 65px #0009;
}
#ziwei-dialog header,#ziwei-dialog footer,#ziwei-dialog .zw-line,#ziwei-dialog .zw-pn,#ziwei-dialog .zw-fate{display:flex;align-items:center;gap:.55em}
#ziwei-dialog header,#ziwei-dialog footer{color:var(--zw-gold);padding:.62em 0;flex:none}
#ziwei-dialog header{justify-content:space-between;border-bottom:1px solid #85663a91}
#ziwei-dialog h2{margin:0;font:inherit;font-size:1.42em;letter-spacing:.095em;text-shadow:0 0 14px #ffcf632e}
#ziwei-dialog h2:before{content:"✦";margin-right:.45em}
#ziwei-dialog .zw-date{color:#d9ccb1;letter-spacing:.055em}
#ziwei-dialog footer{border-top:1px solid #85663a91}
#ziwei-dialog footer small{margin-right:auto;color:var(--zw-faint)}
#ziwei-dialog .zw-content{display:grid;grid-template-columns:43fr 57fr;gap:1em;flex:1;min-height:0;padding:.8em 0}
#ziwei-dialog .zw-scroll{min-width:0;overflow:auto;padding-right:.55em;touch-action:pan-y;overscroll-behavior:contain;scrollbar-color:#997c4e #0c121c;scrollbar-width:thin}
#ziwei-dialog .zw-scroll::-webkit-scrollbar,#ziwei-dialog .zw-content::-webkit-scrollbar{width:4px;background:#121a22}
#ziwei-dialog .zw-scroll::-webkit-scrollbar-thumb,#ziwei-dialog .zw-content::-webkit-scrollbar-thumb{background:#93743e}
#ziwei-dialog select,#ziwei-dialog input,#ziwei-dialog button{
  font:inherit;box-sizing:border-box;min-width:0;color:#f5e4bc;
  background:#111923;border:1px solid var(--zw-line);padding:.37em .55em;
}
#ziwei-dialog button{background:linear-gradient(#3a3c3a,#242527);padding:.38em .85em;touch-action:pan-y}
#ziwei-dialog input{flex:1;user-select:text;-webkit-user-select:text}
#ziwei-dialog [readonly]{border-color:#394449}
#ziwei-dialog :focus-visible{outline:2px solid var(--zw-teal);outline-offset:-2px}
#ziwei-dialog select{padding:.35em .15em;background:#111923;color-scheme:dark}
#ziwei-dialog .zw-owner{color:var(--zw-faint);letter-spacing:.07em}
#ziwei-dialog .zw-fields,#ziwei-dialog .zw-ways,#ziwei-dialog .zw-fit{display:grid;gap:.34em}
#ziwei-dialog .zw-fields{grid-template-columns:26fr 20fr 20fr 34fr}
#ziwei-dialog .zw-ways{grid-template-columns:1fr 1fr;margin:.6em 0}
#ziwei-dialog button[aria-pressed="true"]{border-color:#c7ab64;color:var(--zw-gold);background:#4b4131}
#ziwei-dialog button[data-zw=reroll]{width:100%;color:var(--zw-teal);background:#203537;border-color:#48847d}
#ziwei-dialog button[data-zw=confirm]{color:#2b2012;background:linear-gradient(#ffe3a1,#c29750);border-color:#ffdc8a;padding-inline:1.5em}
#ziwei-dialog button:disabled{opacity:.48;cursor:default}
#ziwei-dialog button:active{filter:brightness(1.25)}
#ziwei-dialog .zw-report{padding:.8em 0 .3em}
#ziwei-dialog .zw-fate{color:var(--zw-gold);border-top:1px solid #85663a91;padding-top:.64em}
#ziwei-dialog .zw-fate strong{font-size:1.24em;letter-spacing:.08em}
#ziwei-dialog .zw-fate em{margin-left:auto}
#ziwei-dialog em{color:#ffd7b0;background:#77382f;border:1px solid #c1735a;font-size:.87em;font-style:normal;padding:0 .24em}
#ziwei-dialog h3,#ziwei-dialog h4{color:#ffedc1;font:inherit;letter-spacing:.06em;margin:.39em 0}
#ziwei-dialog h4{color:var(--zw-gold);margin-top:.9em;display:flex;gap:.5em;align-items:center}
#ziwei-dialog h4:after{content:"";height:1px;background:linear-gradient(90deg,#937242,transparent);flex:1}
#ziwei-dialog blockquote{color:#e7c898;border-left:2px solid #ad8349;margin:.4em 0;padding-left:.6em}
#ziwei-dialog p,#ziwei-dialog .zw-row{margin:.32em 0;color:#d3d9d6;line-height:1.55}
#ziwei-dialog .zw-fit{grid-template-columns:repeat(3,1fr);margin:.6em 0;gap:.22em}
#ziwei-dialog .zw-fit span{background:#899ca215;text-align:center;padding:.3em 0;color:#b8c4c6}
#ziwei-dialog .zw-fit .zw-fit3{background:#99662038;color:#ffda79}
#ziwei-dialog .zw-fit .zw-fit2{color:#9ee0d0}
#ziwei-dialog .zw-row{display:flex;gap:.6em}
#ziwei-dialog .zw-row b{flex:none;min-width:4.4em}
#ziwei-dialog b{font-weight:normal;color:var(--zw-teal)}
#ziwei-dialog .zw-grid{
  display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:repeat(4,minmax(0,1fr));gap:1px;
  position:relative;align-self:center;background:#95784d;outline:1px solid #caab70;
  width:100%;height:100%;max-height:560px;min-width:0;min-height:0;
}
#ziwei-dialog .zw-house{
  display:flex;flex-direction:column;justify-content:center;gap:.47em;padding:.3em .5em;line-height:1.25;
  background:linear-gradient(148deg,#23353b,#111a25 90%);text-align:left;color:#f4eccd;border:0;
}
#ziwei-dialog .zw-house.zw-ming{background:linear-gradient(148deg,#644c31,#291d19 90%)}
#ziwei-dialog .zw-house[aria-pressed=true]{box-shadow:inset 0 0 0 2px #f8d48b,inset 0 0 14px #f8d48b2b}
#ziwei-dialog .zw-pn{gap:.15em;font-size:.93em}
#ziwei-dialog .zw-pn b{color:#d3be90}
#ziwei-dialog .zw-ming b{color:#ffe6ad}
#ziwei-dialog .zw-pn small{margin-left:auto;color:#d0ba88;font-size:.94em}
#ziwei-dialog .zw-stars{font-size:1.1em;color:#fff5d4}
#ziwei-dialog .zw-borrow{font-size:.97em;color:#b5c7d6}
#ziwei-dialog .zw-foot{display:flex;align-items:center;min-height:1.22em;color:#adbdc3}
#ziwei-dialog .zw-foot small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#ziwei-dialog i{display:inline-block;font:inherit;font-size:.91em;line-height:1.29;border:1px solid;padding:0 .1em;margin-right:.26em}
#ziwei-dialog .zw-h0{color:#99e6bd}#ziwei-dialog .zw-h1{color:#ffce70}#ziwei-dialog .zw-h2{color:#9dccff}#ziwei-dialog .zw-h3{color:#ff9b85}
#ziwei-dialog .zw-center{
  grid-area:2 / 2 / 4 / 4;overflow:hidden;touch-action:pan-y;position:relative;display:flex;flex-direction:column;
  align-items:center;text-align:center;justify-content:center;gap:.4em;padding:.6em;isolation:isolate;color:#d1dcd9;
  background:radial-gradient(circle at 52% 47%,#26393e,#131c26 65%,#1d2325)
}
#ziwei-dialog .zw-reading{display:flex;flex-direction:column;gap:inherit;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;scrollbar-width:thin}
#ziwei-dialog .zw-center strong{font:inherit;font-size:1.44em;color:#ffe2a1;letter-spacing:.035em;text-shadow:0 0 12px #f9b85d5c}
#ziwei-dialog .zw-center small{color:var(--zw-faint)}
#ziwei-dialog .zw-wheel{position:absolute;pointer-events:none;width:82%;aspect-ratio:1;border-radius:50%;border:1px solid #b5924a50;
  box-shadow:0 0 0 4px #11171c,0 0 0 5px #aa854144,inset 0 0 0 12px #172123,inset 0 0 0 13px #ba99492e;z-index:-1;
  background:repeating-conic-gradient(#fff59a12 0deg 1deg,transparent 1deg 30deg)}
#ziwei-dialog .zw-wheel:before,#ziwei-dialog .zw-wheel:after{content:"";position:absolute;inset:13%;border:1px solid #c997381f;transform:rotate(22.5deg)}
#ziwei-dialog .zw-wheel:after{transform:rotate(67.5deg)}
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
  #ziwei-dialog header{gap:0;flex-direction:column}
  #ziwei-dialog h2{font-size:1.18em}
  #ziwei-dialog .zw-content{display:flex;flex-direction:column;overflow:auto;touch-action:pan-y}
  #ziwei-dialog .zw-scroll{display:contents}
  #ziwei-dialog .zw-grid{order:2;flex:none;height:min(92vw,520px);font-size:clamp(11px,3.35vw,16px)}
  #ziwei-dialog .zw-report{order:3;padding-top:0}
  #ziwei-dialog .zw-ways{margin:0}
  #ziwei-dialog .zw-house{padding:.25em;gap:.32em}
  #ziwei-dialog .zw-center{gap:.22em}
  #ziwei-dialog .zw-center strong{font-size:1.16em}
  #ziwei-dialog .zw-fields{grid-template-columns:27fr 19fr 19fr 35fr}
  #ziwei-dialog .zw-fields select{font-size:12px}
  #ziwei-dialog footer small{font-size:0}
  #ziwei-dialog footer small i{font-size:11px}
}
@media (max-width:360px){#ziwei-dialog footer small i{display:none}}
`;
