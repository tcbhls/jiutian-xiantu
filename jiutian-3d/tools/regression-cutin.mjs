// 预览只演出，不施放技能；实战用例仍从技能、合击、首领变身和天劫的正式入口触发。
export async function cutin({j,G,P,ui,ok,tick,start,wear,go}) {
  const c=G.CUT, show=()=>document.getElementById("jt-cut"), arc=document.getElementById("jt-arc");
  const modes={full:"完整演出",simple:"精简闪切",off:"关闭"},before=c.state();
  const keys=["jt3d.cutin.mode","jt3d.terrain.quality"];
  const opt=keys.map(k=>localStorage.getItem(k));
  function choose(text) {
    j.openMenu("设置");
    const b=[...ui.panel.querySelectorAll("button[data-i]")].find(b=>b.textContent===text);
    if(!b) throw Error("设置缺少："+text);
    b.click();ui.closePanel();
  }
  try {
    const ids=["gqh","ycs","ay","lsn","jsh","jxm","zfy"];
    const s=await start({realm:17,flags:{chapter2:1,ayEyeCured:1},dust:{partners:ids},
      moveArts:{ma_wind:3},fav:Object.fromEntries(ids.map(id=>[id,165]))});
    choose("精致");
    j.tick(.016,true);
    ok(arc && document.querySelectorAll("#jt-arc").length===1 && getComputedStyle(arc).pointerEvents==="none","像素环单例、触控穿透");
    Object.assign(P,{mp:P.maxMp/2,combat:1,dashCd:.3,dashCharges:1,comboT:.5,comboMax:1.15});
    c.draw(.16,true);
    const at=arc.style.transform, pixels=arc.getContext("2d").getImageData(0,0,108,108).data;
    let blue=0,red=0,green=0;
    for(let i=0;i<pixels.length;i+=4) {
      if(pixels[i+2]>180 && pixels[i]<160) blue++;
      if(pixels[i]>175 && pixels[i+1]<150) red++;
      if(pixels[i+1]>180 && pixels[i]<130) green++;
    }
    ok(arc.style.display==="block" && blue && red && green,"灵力、身法双充能、连段弧实际绘制");
    P.x++; c.draw(.05,true);
    ok(at!==arc.style.transform,"世界坐标投影跟随");
    P.x--; P.mp=P.maxMp;P.hp=P.maxHp;P.comboT=P.comboMax=P.combat=P.dashCd=0;P.dashCharges=2;
    for(let i=0;i<19;i++) c.draw(.1,true);
    ok(arc.style.display==="block","回满后保留两秒");
    for(let i=0;i<6;i++) c.draw(.1,true);
    ok(arc.style.display==="none","回满自动淡出");
    choose("关闭");
    ok(!c.preview() && !show() && c.frame(.1,true)===.1,"关闭特写不触发时停");
    choose("精简闪切");
    ok(c.preview() && show()?.querySelector("img") && !show().querySelector("video"),"精简演出只用立绘");
    ok(show().querySelector("strong").textContent==="九转定海·万钧神珍" &&
      show().querySelector(".seal").textContent==="九环 · 镇海" && show().textContent.includes("一棒定海，万法归尘！"),
      "六阶保留实际招式名，独立加载题词与宣言");
    const elapsed=c.frame(.08,true)+c.frame(.08,true);
    ok(elapsed>.019 && elapsed<.024 && j.gfx.focus>1,"微冻结仅占 0.14 秒并轻推焦");
    window.dispatchEvent(new PointerEvent("pointerdown"));
    ok(!show() && !c.state().active && j.gfx.focus===1 && c.frame(.1,true)===.1,"点击立即解冻并还原镜头");
    for(const [kind,key,name,seal,line] of [
      ["bond","bond_ycs","双剑合璧","双剑 · 潮生","潮生万里，剑映明月！"],
      ["weapon","w_wuya_box","无涯归墟剑","无涯 · 归墟","天罡开匣，万剑归墟！"],
      ["gate","gate_jindan","金丹已成","金丹 · 破劫","九转凝丹，雷火铸道！"],
      ["boss","boss_unknown","首领觉醒","魔变",""]
    ]) {
      c.preview(kind,key,name);
      ok(show().querySelector("strong").textContent===name && show().querySelector(".seal").textContent===seal &&
        show().querySelector(".verse").textContent===line,key+" · 题词查表与缺省回退");
      c.skip();
    }
    choose("完整演出");
    c.preview();
    const video=show()?.querySelector("video");
    ok(show()?.textContent.includes("万钧神珍") && (!video || video.getAttribute("src").startsWith("cutin/")),"完整演出按包内清单加载，缺片无请求");
    for(let i=0;i<38;i++) c.frame(.05,true);
    ok(!show() && j.gfx.focus===1 && !document.querySelector("#jt-cut video"),"正常播完不残留视频与焦距");
    for(let i=0;i<5;i++) { c.preview(); c.frame(.05,true); c.skip(); }
    ok(!show() && document.querySelectorAll("#jt-arc").length===1,"重复播放跳过无重复节点");
    c.preview();await j.travel("sect");
    ok(!show() && !c.state().active && j.gfx.focus===1,"切图中断演出");
    await j.travel("town");go(0,3);
    for(const id of j.DEV.catalog().weapons) {
      G.resetCombat(true);wear(id);j.castS2();
      ok(c.state().lastKey===id && !c.state().active && c.frame(.04,false)===.04,id+" 器灵演出接入、压测不阻塞");
    }
    for(const n of [4,5,6]) {
      G.resetCombat(true);s.ruyi=n;wear("w_ruyi");j.castS2();
      ok(c.state().lastKey===(n<5?"":"w_ruyi_"+n),"如意棒 "+n+" 阶演出门槛");
    }
    G.resetCombat(true);wear("w_old_sword");
    const f=G.spawnFoe(-1,["wolf",0,5]);
    for(const id of ids) {
      G.resetCombat(true);go(0,3);P.combat=5;f.hp=f.mhp=1e6;
      G.COMP.invite(id);
      for(let i=0;i<43;i++) G.COMP.update(.05);
      ok(c.state().lastKey==="bond_"+id,"同游合击触发："+id);
    }
    G.resetCombat(true);
    const boss=G.spawnFoe(-1,["boss",0,5]);j.AI.rage(boss);
    ok(c.state().lastKey==="boss_boss","首领二阶段觉醒");
    await start({realm:8,dev:{freeUpgrade:true}});
    j.trib.tryBreak(false);tick(3);
    ok(c.state().lastKey==="gate_jindan" && j.S.realm===9,"天劫突破触发特写");
    ok(c.state().mode==="full" && !j.S.cutin,"跨卷保留设备设置，不写入角色");
    choose("精致"); j.tick(.016,true);
    const first=j.W.grassField;
    let disposed=0;
    first.addEventListener("dispose",()=>disposed++);
    for(const map of ["town","sect","sea","penglai","tianji","tiangong","huangsha","moyuan","abode"]) {
      await j.travel(map);j.tick(.016,true);
      const mesh=j.W.grassField;
      ok(mesh?.isInstancedMesh && mesh.count===1200 && mesh.parent===j.W.group && j.gfx.mist.density>0,map+" · 单批地被与雾色");
    }
    ok(disposed===1,"地图缓存淘汰只释放一次地被实例");
    const mesh=j.W.grassField;
    choose("流畅");
    ok(mesh===j.W.grassField && mesh.count===400 && !c.state().high,"流畅档原位减密");
    await j.travel("abyss");j.tick(.016,true);
    ok(!j.W.grassField && !j.gfx.mist.density,"秘境不残留地表雾效");
  } finally {
    ui.closePanel();c.reset();
    choose(modes[before.mode]);choose(before.high?"精致":"流畅");
    keys.forEach((k,i)=>opt[i]==null?localStorage.removeItem(k):localStorage.setItem(k,opt[i]));
    await start();
  }
}
