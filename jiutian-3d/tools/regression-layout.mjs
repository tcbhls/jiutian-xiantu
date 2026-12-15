// 构建后可单跑：node jiutian-3d/tools/regression.mjs --mobile --suite=layout
// 仅此组切到小米 14；其它组仍用原来的桌面 / 移动视口。
export async function layout({cdp,evalJS,mobile,run}) {
  const [width,height,deviceScaleFactor,sl]=await evalJS(
    '[innerWidth,innerHeight,devicePixelRatio,document.documentElement.style.getPropertyValue("--sl")]');
  try {
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:850,height:382,deviceScaleFactor:2,mobile:true});
    await cdp.send("Emulation.setTouchEmulationEnabled",{enabled:true,maxTouchPoints:5});
    const report=await run(measure);

    // 用浏览器的原生触摸滚动验证，不能用 scrollTop 赋值代替手指从按钮起滑。
    const {x,y}=await evalJS("("+dragOrigin+")()");
    const touch=(type,touchPoints)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints});
    await touch("touchStart",[{x,y}]);
    for (let i=1;i<=6;i++) await touch("touchMove",[{x,y:y-i*18}]);
    await touch("touchEnd",[]);
    const dy=await evalJS("("+finishDrag+")()");
    return {count:report.count+1,tail:report.tail+"、调试按钮起滑 "+dy+"px 无误触"};
  } finally {
    await evalJS('window.__jt.ui.closePanel();document.documentElement.style.setProperty("--sl",'+JSON.stringify(sl)+')');
    await cdp.send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor,mobile});
    if (!mobile) await cdp.send("Emulation.setTouchEmulationEnabled",{enabled:false});
  }
}

async function measure({j,ui,ok,start,close}) {
  document.documentElement.style.setProperty("--sl","32px");
  await start({q:{m1:0,s1:0}});
  j.tick(.016,true);
  await document.fonts.ready;
  await new Promise(requestAnimationFrame);
  const $=sel=>document.querySelector(sel);
  const rect=sel=>$(sel).getBoundingClientRect();
  const visible=el=>el.getClientRects().length && getComputedStyle(el).visibility==="visible" && +getComputedStyle(el).opacity>0;
  ok(innerWidth===850 && innerHeight===382 && devicePixelRatio===2 && navigator.maxTouchPoints>0,"小米14 850×382 DPR2 触屏");
  const hud=rect("#hud"), quest=rect("#quest");
  ok(visible($("#hud")) && visible($("#quest")) && hud.left>=32 && quest.left>=32 &&
    hud.bottom+4<=quest.top,"挖孔避让、血条与任务间隔 "+(quest.top-hud.bottom)+"px");
  $("#quest-toggle").click();
  ok(!ui.panelOpen && !visible($("#quest-text")) && $("#quest-toggle").getAttribute("aria-expanded")==="false",
    "一键折叠任务不误开菜单");
  $("#quest-toggle").click();
  ok(!ui.panelOpen && visible($("#quest-text")) && rect("#quest").height===quest.height,"任务恢复");
  const radar=rect("#jt-radar");
  ok(radar.width>0 && radar.bottom<rect("#acts").top,"罗盘不压技能区");
  for (const sel of ["#btn-menu","#btn-gm","#b-fly"]) {
    const r=rect(sel);
    ok(r.width>=44 && r.height>=30 && r.right<=innerWidth && r.top>=0 &&
      $(sel).contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)),sel+" 可点 "+r.width+"×"+r.height);
    ok(radar.bottom<r.top || radar.top>r.bottom || radar.right<r.left || radar.left>r.right,"罗盘避让 "+sel);
  }

  // #acts 自身可能一直穿透，技能子按钮仍可用 pointer-events:auto 抢事件。
  function controls(open,name) {
    for (const sel of ["#pad","#acts"]) {
      const box=$(sel), targets=sel==="#pad"?[box]:[...box.querySelectorAll("button")];
      const enabled=targets.some(el=>el.getClientRects().length && getComputedStyle(el).visibility==="visible" &&
        getComputedStyle(el).pointerEvents!=="none");
      ok(open ? !visible(box) && !enabled : visible(box) && enabled,name+" "+sel+(open?" 隐藏且不可点":" 恢复"));
    }
  }
  controls(false,"游戏中");
  const pad=$("#pad"), edge=rect("#pad");
  const steer=(type,dx)=>pad.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:40,pointerType:"touch",
    clientX:edge.left+1+dx,clientY:edge.bottom-1}));
  steer("pointerdown",0);
  const stick=rect("#stick");
  ok(stick.left>=32 && stick.bottom<=innerHeight && stick.right<=edge.right && stick.top>=edge.top &&
    j.input.axis().every(v=>v===0),"贴边落指不越界、不自行移动");
  steer("pointermove",80);
  ok(j.input.axis()[0]>.99,"摇杆向右满行程");
  ui.talk("旁白",["青云镇"]);
  ok(visible($("#dlg")),"对话已打开");
  controls(true,"对话时"); close(); controls(false,"对话后");
  ok(j.input.touchId===null && j.input.axis().every(v=>v===0),"对话打断拖动后摇杆回中");
  ui.openPanel("待选择","<p>请选择一项</p>",[]);
  $("#mask").click();
  ok(ui.panelOpen && !$("#panel .panel-close"),"不可通过遮罩跳过必要选择");
  ui.closePanel();
  $("#quest-text").click();
  ok(ui.panelOpen && $("#panel .tabs .on").textContent==="任务","任务正文仍可查看全文");
  $("#mask").click();
  ok(!ui.panelOpen,"允许退出时点遮罩关闭");

  for (const [sel,name,minTabs] of [["#btn-menu","主菜单",11],["#btn-gm","调试台",5]]) {
    $(sel).click();
    const tabs=$("#panel .tabs"), body=$("#panel .body"), panel=rect("#panel");
    ok(ui.panelOpen && visible($("#mask")) && panel.top>=0 && panel.bottom<=innerHeight,name+" 在视口内");
    const title=rect("#panel h2"), cross=rect("#panel h2 button.panel-close");
    ok(title.height>=28 && cross.width>=34 && cross.height>=28 && cross.right<=panel.right,name+" 标题及快捷关闭");
    const first=tabs.querySelector("button");
    ok(tabs.children.length>=minTabs && tabs.getBoundingClientRect().height>=26 &&
      first?.clientHeight>=20,name+" 标签 "+tabs.children.length+" 个，高 "+tabs.clientHeight+"/"+first?.clientHeight);
    ok([...tabs.children].every(b=>b.scrollHeight<=b.clientHeight && b.getBoundingClientRect().bottom<=tabs.getBoundingClientRect().bottom),
      name+" 标签文字不裁切");
    ok(body.clientHeight>=150 && body.getBoundingClientRect().bottom<=panel.bottom,name+" 正文高 "+body.clientHeight);
    ok(getComputedStyle(tabs).touchAction==="pan-x" && getComputedStyle(body).touchAction==="pan-y",name+" 横滑标签、竖滑正文");
    controls(true,name);
    for (const msg of ["灵石 +3","修为 +2","任务已更新"]) ui.toast(msg);
    const toasts=rect("#toasts");
    ok($("#toasts").children.length<=2 && toasts.height>0 && toasts.top>=0 && toasts.top<80 && toasts.bottom<100 &&
      getComputedStyle($("#toasts")).pointerEvents==="none",name+" 提示限两条且不挡正文");
    if (sel==="#btn-menu") {
      $("#panel h2 button.panel-close").click();
      ok(!ui.panelOpen,"标题关闭菜单"); controls(false,"菜单关闭后");
    }
  }
  const buttons=[...$("#panel .gm-tools").querySelectorAll("button")];
  const area=rect("#panel .body"), boxes=buttons.map(b=>b.getBoundingClientRect());
  ok(boxes.length===4 && boxes.every(b=>b.top===boxes[0].top && b.top>=area.top && b.bottom<=area.bottom &&
    b.left>=area.left && b.right<=area.right && b.height>0),"调试工具首屏一行四列");

  // 浏览器原生起滚会取消 click；另模拟仍合成 click 的 WebView，验证只吞本次点击。
  let clicks=0;
  const target=buttons[0];
  function intercept(e) { e.stopImmediatePropagation(); clicks++; }
  target.addEventListener("click",intercept,true);
  function press(id,dy) {
    function fire(type,offset) {
      target.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:id,pointerType:"touch",
        isPrimary:true,clientX:boxes[0].left+12,clientY:boxes[0].top+6+offset,detail:type==="click"?1:0}));
    }
    fire("pointerdown",0); fire("pointermove",dy); fire("pointerup",dy); fire("click",dy);
  }
  press(41,11); ok(clicks===0,"滑动 11px 抑制误点");
  press(42,0); ok(clicks===1,"下一次点按正常");
  target.removeEventListener("click",intercept,true);
}

function dragOrigin() {
  const body=document.querySelector("#panel .body"), area=body.getBoundingClientRect();
  const rows=[...body.querySelectorAll(":scope > .li button")].map(el=>el.getBoundingClientRect())
    .filter(r=>r.height>0 && r.top>=area.top && r.bottom<=area.bottom);
  if (rows.length<4) throw Error("调试首屏完整操作行不足 4，实际 "+rows.length);
  const r=rows.at(-1), x=r.left+r.width/2, y=r.top+r.height/2;
  if (!document.elementFromPoint(x,y)?.closest(".li button")) throw Error("调试列表起滑按钮被遮挡");
  body.addEventListener("click",e=>{e.stopImmediatePropagation(); body.dataset.mistap="1";},true);
  return {x,y};
}

async function finishDrag() {
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const ui=window.__jt.ui, body=ui.panel.querySelector(".body");
  const dy=body.scrollTop;
  if (!ui.panelOpen || body.dataset.mistap || dy<=0) throw Error("调试按钮起滑失败或误点，scrollTop="+dy);
  ui.panel.querySelector("h2 button.panel-close").click();
  if (ui.panelOpen) throw Error("调试台滑动后无法关闭");
  return dy;
}
