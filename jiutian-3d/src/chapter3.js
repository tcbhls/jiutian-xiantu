// 东海篇剧情运行时。任务步数只记持久进度；遭遇中的敌人、同伴和阵雷不写存档。
import { LINES as L } from "./ch3-lines.js";
import { NPCS3 } from "./data-ch3.js";
import { timeOf, advanceTo } from "./daytime.js";
import { bagCount, bagAdd } from "./items.js";
import { EQUIP, grantGear } from "./equip.js";

export function createChapter3(G) {
  const { P, ui, API: A, fx } = G;
  let guard = null, wave = null, ambushed = false, pending = null;
  const night = () => timeOf(G.S.clock).night > .5;
  const engaged = tag => G.foes.some(f => !f.dead && f.event === tag);
  const defending = () => !!guard && G.mapId === "penglai";
  function reset() { guard = wave = pending = null; ambushed = false; }
  function commit() { G.checkQuests(); G.refreshHud(); G.save(); }
  function teach(id) { if (!G.S.gf[id]) G.EQ.learnGongfa(id); }
  function award(id) {
    if (grantGear(G.S,id)) ui.toast("获传世神兵 · " + EQUIP[id].n);
  }
  function favor(id, fav, qy = 0) { A.fav(id,fav); if (qy) A.qy(id,qy); }
  function bonus(hp = 0, crit = 0, atk = 0) {
    const s = G.S;
    s.bonusHp = (s.bonusHp || 0) + hp;
    s.bonusCrit = (s.bonusCrit || 0) + crit;
    s.bonusAtk = (s.bonusAtk || 0) + atk;
    G.onPetChange(); P.hp = Math.min(P.maxHp,P.hp+hp);
  }
  function show(who, lines, ops, end) {
    const s = G.S;
    ui.talk(who, lines, ops, () => { if (s !== G.S) return; end?.(); commit(); });
  }
  function spawn(kind,x,z,tag) {
    const f = G.spawnFoe(-1,[kind,x,z]);
    f.state = "chase"; f.cd = 1.1; f.event = tag;
    P.medT = 0; P.combat = 4; G.sfx.warn(); return f;
  }
  function startReef() {
    if (guard || G.S.q.c3m3 !== 1 || G.mapId !== "penglai") return;
    const array = !!(G.S.flags.c3_cliffFixed || G.S.gf.gf_mage_turtle);
    guard = { array, timer: 1.5 };
    const f = spawn("siren_gen",0,14.6,"reef");
    if (array) {
      f.hp = f.mhp = Math.round(f.d.hp*.8); f.pow = .8;
      fx.runeCircle(0,G.groundH(0,10.5)+.1,10.5,5.4,2,{palette:"gold"});
    }
    ui.boss(f.d.n,1); ui.zone("午夜护礁 · 云裳并肩",array ? "四象借潮 · 首领气血与攻击削弱两成" : "东侧阵纹不稳，守住阵心！");
    commit();
  }
  function spring() {
    const s = G.S;
    if (s.q.c3m3 !== 2) return;
    function warm(pill) {
      if (s.q.c3m3 !== 2) return;
      if (pill && s.pot < 2) { ui.toast("还需两枚回春丹，可改用灵力驱寒"); return spring(); }
      if (pill) bagAdd(s,"pot",-2);
      favor("ycs",pill ? 14 : 20,pill ? 8 : 16);
      teach("gf_sword_tide"); s.q.c3m3 = 3;
      show("云裳",(pill ? L.pills : L.warm).slice(1)); commit();
    }
    show("云裳",L.spring,[[L.warm[0],() => warm(false)],[L.pills[0],() => warm(true)]]);
  }
  function endReef() {
    const s = G.S;
    if (!guard || s.q.c3m3 !== 1) return;
    const array = guard.array;
    guard = null; s.flags.c3_reef = array ? "array" : "scar";
    s.q.c3m3 = array ? 3 : 2;
    if (array) { favor("ycs",15,10); teach("gf_sword_tide"); }
    // 胜负在结算帧写入，转场在战斗遍历结束后再做，避免回收仍在出招的同伴。
    pending = () => {
      G.resetCombat();
      if (array) show("云裳",["（借潮反震，渔村与散修无一伤亡。云裳收剑归鞘，第一次向你展颜浅笑。）",...L.array]);
      else {
        Object.assign(P,{ x:-14,z:-24.5,y:G.groundH(-14,-24.5),face:Math.PI });
        G.gfx.target.set(P.x,P.y+.9,P.z);
        show("旁白",["（东侧海蚀崖阵光骤断！一头暗潮水煞偷袭渔民，云裳横剑硬接寒煞重击，素白剑袍染血，单膝跪倒在礁石上！）"],null,spring);
      }
      commit();
    };
  }
  function kunChoice(after) {
    const s = G.S;
    if (s.q.c3m4 !== 1 || s.flags.c3_kun) return;
    function choose(save) {
      if (s !== G.S || s.q.c3m4 !== 1 || s.flags.c3_kun) return;
      s.flags.c3_kun = save ? "saved" : "blood"; s.q.c3m4 = 2;
      s.flags.tideBoss = 1; A.bag("blood_nail",1); award("w_longhun_staff");
      if (save) {
        G.PETS.adoptKun(); favor("ycs",18,12);
        show("旁白",["（你握住滚烫刺骨的蚀脉血阵钉，硬生生将它拔出，以金丹灵气梳理幼崽受损的灵脉。鲲鹏幼崽低鸣认主，古龙宫珊瑚座上，沧溟龙魂杖应声而起。）"],null,after);
      } else {
        bonus(65,.06,10); favor("ycs",-20);
        show("云裳",["（你趁幼崽重创，强抽一滴鲲鹏太古真血吞服炼体。鲲鹏泣血长鸣，撞破水幕遁入外海。你拾起珊瑚座上的沧溟龙魂杖，云裳的指尖却攥紧了剑柄。）",...L.blood],null,after);
      }
      commit();
    }
    show("云裳",L.kun,[["拔钉涤煞，救赎神禽",() => choose(true)],["趁虚抽髓，炼化鲲鹏真血",() => choose(false)]]);
  }
  function onKill(f) {
    const s = G.S, F = s.flags;
    if (f.kind === "tide_avatar" && s.q.c3m4 === 0 && !F.c3_kun) {
      s.q.c3m4 = 1; F.tideBoss = 1;
    }
    switch (f.event) {
      case "stele":
        if (F.c3_stele || s.q.c3m2 !== 0) return;
        F.c3_stele = 1; s.q.c3m2 = 1;
        A.give({bag:{c3_rubbing:1,blood_chisel:1}});
        ui.zone("凿阵铁证","回海神祠或前往望潮栈桥南端"); break;
      case "reef": endReef(); break;
      case "ay":
        if (engaged("ay") || F.aySeaSaved) break;
        saveAy(false); break;
      case "jwy":
        if (F.jwyDone || F.jwyRobbed || s.q.sq_jwy !== 1) break;
        F.jwyDone = 1; A.done("sq_jwy"); teach("gf_saber_tide"); award("w_wuya_box");
        pending = () => show("季小满",L.honor); break;
      case "revenge":
        F.jxmFallen = 1; A.fav("jxm",-20); ui.zone("无涯遗泽","剑匣旧诺，至此两绝"); break;
    }
  }
  function saveAy(fog) {
    const s = G.S;
    if (s.flags.aySeaSaved) return;
    s.flags.aySeaSaved = 1; s.q.sq_ay_sea = 1; favor("ay",fog ? 14 : 18,fog ? 0 : 10);
    show("阿萤",fog ? L.fog.slice(1) : ["（阿萤眼眶微热，悄悄松开攥紧你衣袖的手。）……今晚要是打雷，你可别睡得太死。"]);
    commit();
  }
  function ay(s) {
    const F = s.flags, who = "阿萤";
    if (s.q.sq_ay_sea === "done") return { who,lines:["去天机城的时候，别忘了本姑娘！"],ops:[["告辞",null]] };
    if (F.aySeaSaved) {
      if (!night()) return { who, lines:["东海的雷可真响……等入夜了，你还来晒网滩吗？"], ops:[["静候入夜",() => { s.clock = advanceTo(s.clock,"夜晚"); commit(); }],["告辞",null]] };
      const choices = [[L.tea,16,15],[L.ears,20,20],[L.meditate,6,0]];
      return { who, story:true,lines:L.storm,ops:choices.map(([line,fav,qy],i) => [line[0],() => {
        if (s.q.sq_ay_sea === "done") return;
        if (i < 2) F.aySeaNight = i+1;
        favor("ay",fav,qy); A.done("sq_ay_sea"); teach("gf_misc_star");
        show(who,[line[1],...L.firefly]); commit();
      }]) };
    }
    if (engaged("ay")) return {who,lines:["执律使还在礁林里！"]};
    return { who, story:true, lines:[...(F.ayDone === 1 ? L.ayCoin : L.ayNew),...L.ayEye],ops:[
      [L.fog[0],() => {
        if (!F.art_mage && G.EQ.curStyleId() !== "mage" && !(s.intelligence > 0) && !s.herb && !bagCount(s,"copper")) {
          return show(who,["布雾得懂些术法，或借一块赤铜、一株青灵草作引。"]);
        }
        if (s.q.sq_ay_sea == null) A.start("sq_ay_sea");
        saveAy(true);
      }],
      [L.fight[0],() => {
        if (s.q.sq_ay_sea == null) A.start("sq_ay_sea");
        for (const x of [8.6,12.6]) spawn("tianji_enf",x,4.3,"ay");
        commit();
      }], ["暂且避开追兵",null]
    ] };
  }
  function fisher(s) {
    const F = s.flags, who = "钓叟";
    const mage = () => F.art_mage && G.EQ.curStyleId() === "mage" && !EQUIP[s.eq.w].special;
    if (F.dsouDone) {
      const ops = [["告辞",null]];
      if (F.dsouDao && mage() && !s.gf.gf_mage_tide) ops.unshift(["持杖再问覆海之道",() => { teach("gf_mage_tide"); commit(); }]);
      return {who,lines:["鱼钩直，海潮曲。你心中可还有疑问？"],ops};
    }
    function answer(i) {
      if (F.dsouDone) return;
      const lines = [];
      if (i === 0) { bonus(30); lines.push("（钓叟抚掌大笑）好个心宽的小娃娃！（永久气血 +30）"); }
      if (i === 1) { F.dsouDao = 1; A.give({xp:180}); if (mage()) teach("gf_mage_tide"); }
      if (i === 2) { bonus(0,.03); lines.push(L.person[1]); }
      F.dsouDone = 1; A.done("sq_dsou"); teach("gf_mage_turtle");
      show(who,[...lines,"（钓叟起身，以直钩在湿沙上画出一座流转不息的四象海潮古阵。）",...L.teach]); commit();
    }
    const answers = [L.fish,L.dao,L.person].map((line,i) => [line[0],() => answer(i)]);
    function ask(drink) {
      if (drink && !bagCount(s,"wine")) return ui.toast("需桃花酿一壶，醉仙楼有售");
      if (drink) { bagAdd(s,"wine",-1); F.dsouWine = 1; }
      F.dsouAsked = 1; A.start("sq_dsou"); favor("dsou",drink ? 15 : 5);
      show(who,[drink ? L.wine[1] : L.ask[1],...L.question],answers); commit();
    }
    if (F.dsouAsked) return {who,story:true,lines:L.question,ops:answers};
    return {who,story:true,lines:L.hook,ops:[
      [L.sleep[0],() => { favor("dsou",-5); show(who,L.sleep.slice(1)); commit(); }],
      [L.wine[0],() => ask(true)],[L.ask[0],() => ask(false)]
    ]};
  }

  function legacy(s,id) {
    const F = s.flags, who = NPCS3[id].n;
    if (id === "jwy") return {who,story:true,lines:L.will,ops:[
      ["郑重接过剑匣，立誓送达",() => {
        if (F.jwyMet) return;
        F.jwyMet = 1; A.bag("wuya_box_item",1); A.start("sq_jwy"); show(who,["（老剑修长舒了一口气，含笑瞑目。）"]); commit();
      }],
      ["趁人之危，夺下他的储物袋与灵石扬长而去",() => {
        if (F.jwyMet) return;
        F.jwyMet = F.jwyRobbed = 1; s.q.sq_jwy = "done";
        A.give({coin:450,bag:{pojing:1}}); favor("jwy",-20);
        show("旁白",["（季无涯双目圆睁，含恨而终。储物袋上的血色追魂印一闪而没。）"]); commit();
      }],["稍后再来",null]
    ]};
    if (F.jwyRobbed) return {who,lines:["（她盯着你腰间的血迹，缓缓拔出长剑。）那是我爹的储物袋！他临死前，托你带给我的就是这个？"],end:() => {
      if (!engaged("revenge") && !F.jxmFallen) spawn("jxm_wrath",9.5,-4,"revenge");
      G.refreshNpcs();
    }};
    if (s.q.sq_jwy === 0 || s.q.sq_jwy === 1) return {who,lines:s.q.sq_jwy === 0 ? L.daughter : ["追魂使还在，替我守住剑匣！"],end:() => {
      if (s.q.sq_jwy === 0) { bagAdd(s,"wuya_box_item",-1); s.q.sq_jwy = 1; }
      if (!engaged("jwy")) spawn("heisha_hunter",11,-2,"jwy");
      commit();
    }};
    return {who,lines:[F.jwyDone ? "爹的剑匣，在你手里我放心。" : "我在等一位十年没回家的老剑修。"]};
  }
  function drink(s) {
    const who = "陆醉翁";
    if (s.flags.lzwSeaDone) return {who,lines:["天都城再会，老夫请你喝仙界酒！"]};
    return {who,lines:L.reunion,ops:[["奉上桃花酿两壶，对饮听潮",() => {
      if (bagCount(s,"wine") < 2) return ui.toast("需桃花酿两壶");
      if (!s.flags.cellarMet || s.flags.lzwSeaDone) return;
      bagAdd(s,"wine",-2); s.flags.lzwSeaDone = 1; teach("gf_gourd_nine"); show(who,L.drink); commit();
    }],["改日带酒再来",null]]};
  }
  function inspect(s) {
    const F = s.flags;
    const ops = [[L.tease,-5,0],[L.repair,10,6],[L.jade,12,8]].map(([line,fav,qy],i) => [line[0], () => {
      if (F.c3_patrol) return;
      F.c3_patrol = ["tease","repair","jade"][i];
      if (i === 1) F.c3_cliffFixed = 1;
      favor("ycs",fav,qy); show("云裳",[line[1]]); commit();
    }]);
    show("云裳",L.inspect,ops);
  }
  function sparResult(win) {
    const s = G.S;
    if (!win) return show("云裳",["剑随潮走，莫与潮争。休整片刻再来吧。"]);
    s.flags.c3_spar = 1; teach("gf_sword_tide");
    const lines = ["（云裳收剑抱拳）好剑法！再听一回这潮声，便知我这一剑的来处。"];
    if (!s.flags.zixiaoDone && s.realm >= 9 && s.gf.gf_sword_bolt && s.gf.gf_mage_thunder) {
      s.flags.zixiaoDone = 1; teach("gf_sword_thunder");
      fx.thunderStrike(P.x,P.y,P.z,2); lines.push("（雷雨落海，剑光引动九天紫电。御剑与五雷道法融为一体，顿悟《紫霄剑雷》！）");
    }
    show("云裳",lines); commit();
  }
  function yun(s) {
    const F = s.flags, who = "云裳", ops = [];
    if (s.q.c3m3 === 0) return {who,lines:L.audience.slice(0,1),end:() => { F.c3_metYcs = 1; commit(); }};
    if (s.q.c3m3 === 1 && !F.c3_patrol) ops.push(["陪她巡视护岛阵纹，共议守御之策",() => inspect(s)]);
    ops.push(["听潮崖 · 雷雨论剑",() => {
      if (guard || P.combat > 0) return ui.toast("请先脱战");
      G.startDuel(true,"ycs_pl");
    }]);
    const r = A.rel("ycs"), trusted = (s.fav.ycs || 0) >= 90 && r.qy >= 45;
    if (F.c3_reef && s.q.c3m3 !== 2) {
      if (!F.daolv && trusted && !F.c3_bond) ops.push(["以剑为凭，与云裳结为道侣",() => {
        A.setStage("ycs",4); A.daolv("ycs"); bond("daolv");
      }]);
      if (!F.c3_bond && (F.c3_spar || F.daolv === "ycs")) ops.push(["以生死剑友之名，践守海盟",() => bond("friend")]);
    }
    function bond(kind) {
      if (F.c3_bond) return;
      F.c3_bond = kind; award("w_bihai");
      show(who,["（她解下佩剑，双手平托，剑身映出一弯海月。）一人守岛十二载，今日终于有人与我分担。碧海潮生，往后见剑如见我。"]); commit();
    }
    ops.push(["告辞",null]);
    const tip = !F.c3_reef || F.c3_bond ? "风起海上，道友可愿听潮论剑？" :
      "并肩守礁，论剑胜我，便是生死剑友。若愿结契，须心意相通（好感90、情意45，未结道侣）。";
    return {who,lines:[tip],ops};
  }
  function hall(s) {
    const F = s.flags, who = "沧海真人";
    if (s.q.c3m3 === 0) {
      const mirror = s.q.dk1 === "done" || s.eq.b === "b_taiji_mirror";
      const lines = mirror ? [L.mirror[0],"云裳："+L.mirror[1],L.mirror[2]] : [...(F.c3_metYcs ? [] : ["云裳："+L.audience[0]]), L.audience[1]];
      return {who,lines,end:() => {
        if (s.q.c3m3 !== 0) return;
        F.c3_metYcs = 1; s.q.c3m3 = 1;
        if (mirror) { A.give({xp:200,coin:180,bag:{tide_order:1}}); favor("ycs",10); }
        commit();
      }};
    }
    if (s.q.c3m3 === 3) return {who,lines:["（老人将一枚沉甸甸的青玉盟印放入你掌中。）这是蓬莱镇海盟印。回望潮镇西南灵礁，入幽冥黑潮秘境，寻出五层深渊下的祸根！"],end:() => {
      if (s.q.c3m3 !== 3) return;
      A.bag("penglai_token",1); A.done("c3m3"); A.start("c3m4"); commit();
    }};
    if (s.q.c3m4 === 2) return {who,lines:L.ending,end:() => {
      if (F.chapter3) return;
      F.chapter3 = 1; A.done("c3m4"); A.give({xp:500,coin:400,bag:{pojing:1,alliance_letter:1}});
      ui.zone("第三章 · 东海蓬莱 完","海盟密函 · 中州三城待查"); commit();
    }};
    return {who,lines:[F.chapter3 ? "海潮有信。待你从中州归来，老夫在此相候。" : s.q.c3m3 === 1 ? "子夜大潮将至。听潮崖有守阵人，东礁有传阵人，去看看吧。" : "海眼未宁，劳烦小友。"]};
  }
  function openRoute() {
    const s = G.S;
    if (s.q.c3m2 !== 1) return;
    s.flags.penglaiOpen = 1; A.done("c3m2"); A.start("c3m3"); commit();
  }
  function talk(id) {
    const s = G.S, who = NPCS3[id].n;
    switch (id) {
      case "scr":
        if (s.q.c3m1 === 1) return {who,lines:L.shrine,end:() => {
          if (s.q.c3m1 !== 1) return;
          A.done("c3m1"); A.start("c3m2"); commit();
        }};
        if (s.q.c3m2 === 1) return {who,lines:L.evidence,end:openRoute};
        return {who,lines:["灵礁在栈桥西侧。白昼潮高，入夜退潮，须御剑飞渡。"],ops:[
          ["在祠前打坐入夜",() => { s.clock = advanceTo(s.clock,"夜晚"); commit(); }],["告辞",null]]};
      case "chzr": return hall(s);
      case "ycs_pl": return yun(s);
      case "ay_sea": return ay(s);
      case "dsou": return fisher(s);
      case "jwy": case "jxm": return legacy(s,id);
      case "lzw_pl": return drink(s);
    }
  }

  function spots() {
    const s = G.S, F = s.flags, out = [];
    const add = (x,z,r,text,fn) => out.push({x,z,r,text,fn:() => {
      if (P.fly) G.setFly(false,true);
      if (!P.fly && !G.busy()) return fn();
    }});
    if (G.mapId === "sea") {
      if (s.q.c3m2 === 0 && !engaged("stele")) add(-10,21,2,"调查退潮古阶",() => {
        if (!night()) return ui.toast("白昼潮水漫过礁盘，需待入夜退潮（或在祠前打坐入夜）古阶方会显露");
        show("旁白",L.stele,null,() => spawn("scout_blood",-10.6,22.6,"stele"));
      });
      if (s.q.c3m2 === 1) add(7,21.2,1.8,"呈交铁钎 · 开启渡船",() => show("守祠人",L.evidence,null,openRoute));
      if (s.q.c3m4 === 1) add(-10,21,2,"查看阵眼中的鲲鹏",() => kunChoice());
      if (!F.seaWaveBody && !wave) add(20.5,16.5,2,"怒潮礁 · 肉身搏浪",() => {
        if (s.realm < 9 && !F.art_body) return ui.toast("需金丹期或已悟体修真解");
        wave = { t:.2,n:0 }; ui.zone("九重惊涛","守在怒潮礁上，不退九浪");
      });
    } else if (G.mapId === "penglai") {
      if (s.q.c3m3 === 1 && !guard) add(0,10.5,2.4,"南岸护礁 · 守阵",() => {
        if (!night()) return show("云裳",["潮未至，还可再作准备。"],[
          ["守在阵心，静候子夜",() => { s.clock = advanceTo(s.clock,"夜晚"); startReef(); }],
          ["先去巡阵",null]]);
        startReef();
      });
      add(-14,-24.5,2.6,s.q.c3m3 === 2 ? "隔雾驱寒" : "浸泡海眼温泉",() => {
        if (s.q.c3m3 === 2) return spring();
        if (P.combat > 0) return ui.toast("先脱战再静养");
        A.heal(); commit();
      });
    }
    return out;
  }
  function update(dt) {
    if (P.dead || G.busy()) return;
    if (pending && !ui.dlgOpen) { const fn = pending; pending = null; fn(); return; }
    const s = G.S, map = G.mapId;
    if (ui.dlgOpen || ui.panelOpen || G.inDuel() || (map !== "penglai" && map !== "sea")) return;
    if (guard && guard.array && (guard.timer -= dt) <= 0) {
      guard.timer = 2.35;
      for (const f of G.foes) if (!f.dead && (f.event === "reef" || f.summoned)) {
        fx.thunderStrike(f.x,G.groundH(f.x,f.z),f.z,1.8,{palette:"gold"});
        G.damageFoe(f,58,false,0,0,0);
      }
    }
    if (wave) {
      if (P.fly || Math.hypot(P.x-20.5,P.z-16.5) > 2.6) { wave = null; ui.toast("退出礁盘，搏浪中断"); return; }
      if ((wave.t -= dt) <= 0) {
        wave.t = .52; wave.n++; fx.petKunTide(P.x,P.y,P.z,1.8+wave.n*.14);
        G.gfx.shake = .13; ui.float("第"+wave.n+"重",{x:P.x,y:P.y+2,z:P.z},"info");
        if (wave.n === 9) {
          wave = null; s.flags.seaWaveBody = 1; bonus(35); teach("gf_body_wave"); award("w_zhenhai_gauntlet");
          show("旁白",["（九重惊涛尽退，气血沸腾，永久气血 +35。礁底沉船的玄铁舱中，一双镇海玄武拳铠破水而出！）"]); commit();
        }
      }
    }
    const wild = map === "sea" ? P.z > 4 && P.z < 16 && Math.abs(P.x-7)>2 : P.z > 4 && P.z < 16;
    if (s.flags.jwyRobbed && !ambushed && wild && !P.fly && !guard && !engaged("revenge")) {
      ambushed = true; spawn("heisha_hunter",P.x+1.8,P.z-1.5,"ambush"); ui.toast("追魂印发作 · 黑煞宗追魂使来袭！");
    }
  }
  return { talk, spots, onKill, update, reset, defending, kunChoice, sparResult, engaged };
}
