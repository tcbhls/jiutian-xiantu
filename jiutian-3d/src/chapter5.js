// 第五章上卷。切图、重开和败退仅废弃本场敌人；所有已调查的线索都能从地图续接。
import { MOYUAN as M } from "./map-moyuan.js";
import { COURT, syncChapter5 } from "./data-ch5.js";
import { LINES as L } from "./ch5-lines.js";

export function createChapter5(G) {
  const {ui,P,API:A}=G;
  let battle=null, plaque=null;
  const leave=["告辞",null];
  const defending=()=>!!G.WAR?.active();
  const engaged=()=>!!battle || defending();
  const year=()=>Math.floor((G.today()-1)/12);
  const disc=()=>G.S.q.sq_lsn==="done";
  const hidden=id=>id==="zfy" && !G.S.flags.chapter4;
  function reset() {
    battle=null;
    if (plaque) ui.removeLabel(plaque);
    plaque=null;
  }
  function sync() {
    const s=G.S, f=s.flags;
    syncChapter5(s);
    if (G.mapId==="moyuan") {
      const W=G.W;
      W.echo.visible=!f.c5Echo; W.core.visible=!f.c5Core;
      W.seals.forEach((node,i)=>{node.visible=!(f.c5Seals&(1<<i));});
    }
    if (G.mapId==="town" && f.c5Li==="law" && !plaque)
      plaque=ui.label("sign","柳氏阵堂",{x:COURT[0],y:0,z:COURT[1]},2.7);
  }
  function commit() { G.checkQuests(); G.refreshHud(); G.save(); }
  function show(who,lines,ops) {
    ui.talk(who,lines,ops);
  }
  function dialogue(who,lines,ops=[],story=true) {
    return {chapter5:true,who,story,lines,ops:[...ops,leave]};
  }
  function annual(f) {
    if (f.c5Li!=="law" || f.c5GiftYear>=year()) return;
    f.c5GiftYear=year();
    A.give({bag:{star_iron:2,millennium_zhi:1}});
    ui.toast("柳氏阵堂 · 三娘寄来本年贺礼");
    G.save();
  }
  function ending(f) {
    return ["护山评定 · "+f.c5Grade+"　山门 "+f.c5Gate+"%　生还盟友 "+f.c5Alive+" 人",
      ...(f.c5Li==="law"?["青云镇西巷新挂的「柳氏阵堂」匾下，第一批避难百姓安然归家。"]:[]),
      ...(f.c5Eyes===3?["断魂关外，一串血玉铃响了三声。没有一个人倒下。"]:[]),...L.end];
  }
  function update() {
    const f=G.S.flags;
    if (f.c5Li!=="law" || f.c5GiftYear===year() || engaged() || G.busy() || G.inDuel() ||
      ui.dlgOpen || ui.panelOpen || P.combat>0) return;
    annual(f);
  }

  function trust(s,f) {
    return dialogue("柳三娘",[...(disc()?L.old:L.new),...L.trust],[
      ["接过木匣，替柳家寻亲",()=>{
        if (f.c5Trust || G.S!==s) return;
        // 旧版防守结局只记了通关，缺实物时由三娘取出镇长寄存的那一枚。
        const lost=!s.bag.licang_tally;
        if (lost) A.bag("licang_tally",1);
        f.c5Trust=1;
        A.fav("lsn",disc()?15:8); commit();
        show("柳三娘",[...(lost?["黑石老人把调兵符留在我这儿了。快收好，断魂关用得上。"]:[]),...L.promise]);
      }]
    ],false);
  }
  function saint(s,f) {
    if (!f.c5Trust) return dialogue("祝绯烟",["你要寻西边的旧堂？先去青云镇醉仙楼问问，那位柳掌柜肯不肯让你动她家的门。"]);
    function agree(pact) {
      if (G.S!==s || f.c5Pact || (!pact && f.zfyMet)) return;
      if (!f.zfyMet) { f.zfyMet=1; G.RD.meet("zfy"); A.fav("zfy",12); A.qy("zfy",10); }
      if (pact) { f.c5Pact=1; A.fav("zfy",18); A.qy("zfy",10); }
      commit();
      show("祝绯烟",pact?L.ally:L.alone);
    }
    const ops=[];
    if (!f.c5Pact) ops.push(["与她结盟，同断三座副阵",()=>agree(true)]);
    if (!f.zfyMet) ops.push(["只借路寻柳衡，暂不结盟",()=>agree(false)]);
    return dialogue("祝绯烟",!f.zfyMet?L.first:!f.c5Pact?L.alone:f.c5Eyes<3?L.wait:
      ["三道副阵再也点不着了。今后再见我，叫绯烟便好。"],ops,!f.zfyMet);
  }

  function gate(s,f) {
    // 由胜利通告指引玩家回山门。首读不用选项打断，日后可再听一次。
    if (f.chapter5) {
      if (!f.c5Grade) return null;
      if (f.c5After) return dialogue("陆小川",["当年的入山名册，至今还留着你那一行。"],[
        ["重听战后诸事",()=>show("第五章 · 东门见晓",ending(f))]
      ],false);
      return {chapter5:true,story:true,who:"陆小川",lines:ending(f),ops:null,
        end:()=>{ if (G.S===s) { f.c5After=1;G.save(); } }};
    }
    const ready=s.realm>=17, lines=[...L.gate];
    if (f.dk2_done==="cover") lines.push("秦烈把当年的亏空单子钉在问剑台上，带人守在那里。纪霜从丹房送来了药。");
    if (f.dk2_done==="law") lines.push("严长老说，当年他罚过自己，今日也不能让别人站在他前头。戒律大阵已开。");
    if (f.dk2_done==="extort") lines.push("有人翻出那本封口的暗账，外门人心散了。魔军正往缺口增兵！");
    if (f.c4_han==="bribed") lines.push("周执事失踪后，阵心那边一直由韩崇经手。今夜他的口令，怎么还没送到？");
    lines.push("已破血祭副阵 "+f.c5Eyes+"/3。"+(f.c5Eyes<3?"现在开战，余下阵眼仍会助长魔威。":"三道血流俱断，魔军后力已绝。"));
    if (!ready) lines.push("血雾侵元神，先在静心处渡过化神劫再来。");
    return dialogue("陆小川",lines,ready?[["擂响战鼓 · 守青云七十二峰",()=>{
      if (G.S!==s || f.chapter5 || !f.c5Core || engaged()) return;
      if (!G.WAR.start()) ui.toast("先结束当前战斗，再来山门擂鼓");
    }]]:[]);
  }
  function talk(id) {
    const s=G.S, f=s.flags;
    if (id==="zfy" && !f.chapter4) return dialogue("祝绯烟",["先去稳住青云古井。"]);
    if (!f.chapter4) return null;
    if (id==="zfy") return battle?dialogue("祝绯烟",["先应敌！"]):saint(s,f);
    if (id==="lsn" && !f.c5Trust) return trust(s,f);
    if (id==="lsn" && f.c5Felled && !f.c5Li)
      return dialogue("柳三娘",["西侧酒窖再往北，是咱家后院。等酒客散了，去那儿说。"]);
    if (id==="lxc" && f.c5Core && !defending()) return gate(s,f);
    return null;
  }

  function confront() {
    const ops=[["正面决战 · 斩厉沧",()=>fight(-1,false)]];
    if (G.S.gf.gf_misc_dragon_trap)
      ops.push(["借天机困龙阵生擒厉沧",()=>fight(-1,true)]);
    else ops.push(["打听生擒之法",()=>show("残阵遗音",L.trap)]);
    show("厉沧",[...L.face,...(disc()?["柳氏阵盘在袖中震动，旧日的护身阵可以再挡一劫。"]:[])],[...ops,leave]);
  }
  function fight(index,bind) {
    const s=G.S,f=s.flags;
    if (engaged() || G.busy() || G.inDuel() || G.mapId!=="moyuan") return;
    if (index<0 && (!f.c5Echo || f.c5Felled || (bind && !s.gf.gf_misc_dragon_trap))) return;
    if (index>=0 && (!f.c5Pact || f.c5Seals&(1<<index))) return;
    if (P.fly) G.setFly(false);
    const [x,z]=index<0?M.duel:M.seals[index];
    const target=G.spawnFoe(-1,[index<0?"licang":"blood_guard",x,z-1.6]);
    target.state="chase";target.cd=1.25;target.event=index<0?"c5:licang":"c5:seal"+index;
    battle={target,index,bind};
    if (index<0 && disc()) {
      P.shield=Math.max(P.shield,P.maxHp*.35);
      P.shieldT=Math.max(P.shieldT,40);ui.toast("柳氏旧阵 · 护盾三成半");
    }
    if (bind) {
      G.fx.ring(x,G.groundH(x,z)+.08,z,3.8,0x7fffe3,2.3);
      target.trapT=3;
    }
    P.medT=0;P.combat=4;G.sfx.warn();commit();
  }
  function onKill(foe) {
    if (!battle || battle.target!==foe) return;
    const {index,bind}=battle, f=G.S.flags;
    battle=null;
    if (index>=0) { sever(index);return; }
    f.c5Felled=1;
    if (bind) f.c5Captive=1;
    commit();show("屠阵台",bind?L.capture:L.slain);
  }

  function court(s,f) {
    function settle(choice) {
      if (G.S!==s || f.c5Li || !f.c5Felled || (choice!=="slain")!==!!f.c5Captive) return;
      f.c5Li=choice;delete f.c5Captive;
      A.fav("lsn",30); A.qy("lsn",20);
      if (choice==="vengeance" && !s.gf.gf_misc_meridian) G.EQ.learnGongfa("gf_misc_meridian");
      if (choice==="law") {
        s.renown=(s.renown||0)+15; A.contrib(300); annual(f);
      }
      A.give({xp:900,coin:choice==="slain"?1500:600});
      commit();
      show("柳三娘",choice==="slain"?L.plain:[...(choice==="law"?L.law:L.revenge),
        "那两半血符，你带上。循着暗线往魔渊北端去，莫让青云变成第二座柳氏阵堂。"]);
    }
    const ops=f.c5Captive?[
      ["交三娘手刃仇人 · 柳家指法",()=>settle("vengeance")],
      ["押往青云执法堂 · 阵堂重开，岁岁贺礼",()=>settle("law")]
    ]:[["交还两半血符，告慰柳衡",()=>settle("slain")]];
    show("醉仙楼 · 后院",[...L.home,...(f.c5Captive?L.ask:[])],[...ops,leave]);
  }
  function sever(i) {
    const s=G.S, f=s.flags;
    if (!f.c5Pact || f.c5Seals&(1<<i)) return;
    f.c5Seals=(f.c5Seals||0)|(1<<i);
    A.fav("zfy",15); A.qy("zfy",10);
    const [x,z]=M.seals[i];
    G.fx.ring(x,G.groundH(x,z)+.05,z,3,0xff8f9e,1);
    const lines=[L.freed[i]];
    if (f.c5Seals===7) {
      lines.push(...L.lotus);
      if (G.grantGear(s,"w_xuelian")) ui.toast("获得 · 绯烟血莲刃");
      f.gotRuyiMat5=1;
      if (!s.bag.ruyi_mat5 && s.ruyi<6) A.give({bag:{ruyi_mat5:1}});
      if (A.rel("zfy").stage<2) A.setStage("zfy",2);
    }
    commit();show("祝绯烟",lines);
  }
  function seal(i) {
    const ops=L.answers.map((text,j)=>[text,()=>j===i?sever(i):fight(i,false)]);
    ops.push(["强攻，击退守阵刀卫",()=>fight(i,false)],leave);
    show("三煞镇脉台",[L.seals[i],"（若未能趁势破阵，便须击退闻声而来的守卫。）"],ops);
  }

  function spots() {
    const s=G.S,f=s.flags,map=G.mapId,out=[];
    if (!f.chapter4 || engaged()) return out;
    const add=([x,z],text,fn)=>out.push({x,z,text,r:2.15,fn:()=>{
      if (G.S===s && G.mapId===map && !engaged()) fn();
    }});
    // 同游或入府后，空出的原址仍可触发同一场交谈，不解散现有队伍。
    function absent(id,point,label) {
      if (G.npcs.some(n=>n.id===id && n.a.root.visible)) return;
      add(point,label,()=>{ const d=talk(id); if (d) show(d.who,d.lines,d.ops); });
    }
    if (map==="town") {
      if (!f.c5Trust) absent("lsn",[1.6,-5.2],"请柳三娘辨认血符");
      if (f.c5Felled && !f.c5Li) add(COURT,"醉仙楼后院 · 了断旧债",()=>court(s,f));
    }
    if (map!=="moyuan") return out;
    absent("zfy",M.saint,"唤祝绯烟商议破阵");
    if (!f.c5Trust || !f.zfyMet) return out;
    if (!f.c5Bones) add(M.bones,"收殓柳衡遗骨",()=>{
      f.c5Bones=1;commit();show("琉璃焦土",L.bone);
    });
    else if (!f.c5Echo) add(M.echo,"唤醒残阵留影",()=>{
      if (f.c5Echo) return;
      f.c5Echo=1; A.give({xp:disc()?600:300});commit();
      show("柳氏阵堂 · 三十年前",[disc()?"柳氏阵盘补齐残纹，旧日门庭豁然洞开。":"你以铜印补上残纹，借血符一点灵光照亮旧日门庭。",...L.vision]);
    });
    else if (!f.c5Felled) add(M.duel,"叩响屠阵台",()=>confront());
    if (f.c5Pact) M.seals.forEach((point,i)=>{
      if (!(f.c5Seals&(1<<i))) add(point,"截断"+["引魂","聚煞","燃血"][i]+"副阵",()=>seal(i));
    });
    if (f.c5Li && !f.c5Altar) add(M.altar,"查探血雾祭坛",()=>{
      f.c5Altar=1;commit();show("血雾祭坛",L.altar);
    });
    if (f.c5Altar && !f.c5Core) add(M.core,"逆转母阵",()=>{
      show("血祭母阵眼",["已断副阵 "+f.c5Eyes+"/3。夺枢后仍可回来破阵，山门开战时才会决定魔军强弱。"],[
        ["以柳衡阵印夺枢",()=>{
          if (G.S!==s || f.c5Core) return;
          f.c5Core=1;A.give({xp:1200});commit();show("血影魔君",L.core);
        }],leave
      ]);
    });
    return out;
  }
  return {sync,reset,update,spots,talk,onKill,engaged,hidden,defending};
}
