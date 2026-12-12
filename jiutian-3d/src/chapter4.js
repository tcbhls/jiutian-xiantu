// 百城风云：城市可以交错探索。战斗只保存开战前已确认的抉择，击败指定事件实例才结算。
import { buildRuyiTalk } from "./ruyi.js";
import { VB } from "./gfx.js";
import { bagCount, bagAdd } from "./items.js";
import { EQUIP, grantGear } from "./equip.js";
import { LINES as L } from "./ch4-lines.js";
import { NPCS4, syncChapter4 } from "./data-ch4.js";
import { createMarket4 } from "./ch4-market.js";

export function createChapter4(G) {
  const {P,ui,API:A,fx} = G;
  let event = null, stance = null, defended = null;
  const oldStall = buildRuyiTalk(G).ay;
  const market = createMarket4(G,{commit,show,teach,move,fight,dialog});
  const defending = () => event?.event === "c4:king" && G.mapId === "town";
  const leave = ["告辞",null];
  const hasNine = s => s.gf.gf_mage_turtle && s.flags.ninePalaceLore && s.realm >= 13;
  const at = (x,z,r) => Math.hypot(x-P.x,z-P.z) < r;
  function reset() { event = stance = defended = null; }
  function commit() { G.checkQuests(); G.refreshHud(); G.save(); }
  function teach(id) { if (!G.S.gf[id]) G.EQ.learnGongfa(id); }
  function move(id,lv=1) {
    if ((G.S.moveArts[id] || 0) >= lv) return;
    G.S.moveArts[id] = lv;
    const names = { ma_thunder:"九霄雷光遁", ma_shadow:"血影瞬步", ma_maze:"萤火迷踪步", ma_bull:"金刚踏罡冲" };
    ui.toast("习得身法 · " + names[id] + (lv === 2 ? " 二重" : ""));
  }
  function gift(id) { if (grantGear(G.S,id)) ui.toast("获得 · " + EQUIP[id].n); }
  function dialog(who,lines,ops=[],story=false) {
    return {chapter4:true,story,who,lines,ops:[...ops,leave]};
  }
  function show(who,lines,ops) {
    const s = G.S;
    ui.talk(who,lines,ops,() => { if (G.S === s) commit(); });
  }
  function fight(tag,kind,x,z) {
    if (event || stance || G.inDuel() || G.busy()) { ui.toast("先了结眼下的事"); return false; }
    if (P.fly) G.setFly(false);
    const foe = G.spawnFoe(-1,[kind,x,z]);
    foe.state = "chase"; foe.cd = 1.1; foe.event = "c4:" + tag; event = foe;
    P.medT = 0; P.combat = 4; G.sfx.warn(); commit(); return true;
  }

  // 地图对象归地图缓存所有；切档时按新旗标更新可见性，不在逐帧重复创建网格。
  function sync() {
    const s = G.S, f = s.flags, W = G.W;
    syncChapter4(s,G.mapId);
    if (W?.aguBlade) W.aguBlade.visible = !f.aguBlade;
    if (W?.lppStele) W.lppStele.visible = f.c4_star === "take_fire";
    if (W && G.mapId === "town") {
      const martyr = f.c4_tide === "martyr_zdc";
      if (martyr && !W.zdcGrave) {
        const y = G.groundH(-4,16);
        W.zdcGrave = new VB().boxB(-4,y,16,1.4,.23,.87,0x716757)
          .boxB(-4,y+.2,16,.72,1.06,.32,0x8d8880).boxB(-4,y+1.26,16,.83,.11,.44,0x68645a).mesh();
        W.zdcSpear = new VB().boxB(-3.55,y,16,.06,1.92,.06,0x50332a)
          .boxB(-3.55,y+1.9,16,.1,.36,.1,0xd8e5ee).boxB(-3.41,y+1.79,16,.33,.11,.07,0xac3e30).mesh();
        W.group.add(W.zdcGrave,W.zdcSpear);
      }
      if (W.zdcGrave) { W.zdcGrave.visible = martyr; W.zdcSpear.visible = martyr && !f.tookSpear; }
    }
  }
  function hidden(id) {
    const s = G.S, f = s.flags;
    if (id === "zzs") return f.c4_han === "bribed";
    if (id === "zdc") return defending() || f.c4_tide === "martyr_zdc";
    if (id === "lpp") return event?.event === "c4:take";
    // 卦摊迁到茶摊旁，旧章机缘随人走，东海未完的惊雷夜仍可回望潮镇补交。
    if (id === "ay") return !!f.ayCitySaved;
    if (id === "ay_sea") return f.ayCitySaved && s.q.sq_ay_sea === "done";
    return false;
  }

  function talk(id) {
    const s = G.S, f = s.flags;
    if (!f.chapter3) return NPCS4[id] ? dialog(NPCS4[id].n,L.trace,[],true) : null;
    if (event && (NPCS4[id] || (id === "zdc" && defending())))
      return dialog(NPCS4[id]?.n || "赵大川",["（战事未了，先应敌！）"],[],true);
    switch (id) {
      case "syq": return scholar(s,f);
      case "qgs": return market.money();
      case "lzw_tj": return wine(s,f);
      case "sxc_tg": return smith(f);
      case "lpp": return furnace(s,f);
      case "dyq": return market.broker();
      case "agu": return guide(f);
      case "ay_tj": return escape(s,f);
      case "ay_home": return reunion(s,f);
      case "wxz":
        if (f.ayCitySaved && !f.ayGrandpaMet) return dialog("吴瞎子",L.grandpa,[
          ["扶爷孙二人坐下",() => {
            if (f.ayGrandpaMet) return;
            f.ayGrandpaMet = 1; favorAy(30,15); commit(); show("阿萤",L.home);
          }]
        ],true);
        break;
      case "zzs":
        if (f.kuguDead && !f.c4_han && !f.hanTrial) return letter(s,f);
        break;
      case "zdc":
        if (s.q.c4m4 === 0) return defend(s,f);
        if (s.q.c4m4 === 1) return dialog("赵大川",f.zdcBody ? L.apprentice : L.alive,[
          [f.zdcBody ? "收徒，接过守门破阵枪" : "接过守门破阵枪",() => takeSpear(f)]
        ],true);
        break;
      case "hsl":
        if (s.q.c4m4 === 3) return dialog("黑石老人",L.tally,[
          ["稳住古井南阵眼",() => {
            if (f.chapter4) return;
            f.chapter4 = 1; A.give({xp:1200,coin:800}); G.sfx.quest(); commit();
            show("青云镇 · 古井",[...(f.c4_han === "bribed" ? L.warning : []),...L.ending]);
          }]
        ],true);
    }
    return null;
  }

  // 炉火与星斗：判定隐藏线时只认已经习得的阵法，不要求当下装备。
  function scholar(s,f) {
    const who = "沈砚秋", ops = [];
    if (!f.c4_syq) ops.push(["呈上蚀脉血阵钉",() => {
      if (f.c4_syq) return;
      f.c4_syq = 1; A.fav("syq",15); commit(); show(who,[...L.inspect,...L.proposal]);
    }]);
    if (!f.ninePalaceLore) ops.push(["论九宫护劫阵理",() => show(who,L.test,[
      ["死守中宫",() => show(who,L.wrong)],
      ["中宫承雷，分还八方",() => {
        if (f.ninePalaceLore) return;
        f.ninePalaceLore = 1; A.fav("syq",45); commit(); show(who,L.lore);
      }]
    ])]);
    else if (!f.dragonAnswer) ops.push(["阵道再问 · 困龙",() => show(who,L.secondTest,[
      ["锁住水脉",() => {
        if (f.dragonAnswer) return;
        f.dragonAnswer = 1; A.fav("syq",45); teachByFavor(s); commit(); show(who,L.dragon);
      }],["加固四柱",() => show(who,L.wrong)]
    ])]);
    if (f.ninePalaceLore && ((s.fav.syq >= 60 && !s.gf.gf_sword_star) ||
      (f.dragonAnswer && s.fav.syq >= 90 && !s.gf.gf_misc_dragon_trap)))
      ops.push(["领悟星辰剑阵",() => { teachByFavor(s); commit(); }]);
    if (f.c4_syq && f.yanmoDead && !f.c4_star && !f.c4Choice) {
      ops.unshift(["议定炉火去留",() => show(who,L.decision,[
        ["护生拒抽 · 城外破阵",() => chooseStar(s,"guard_fire")],
        ["强取地火 · 守火人将死",() => chooseStar(s,"take_fire")],
        hasNine(s) ? ["九宫代火 · 保全两城",() => chooseStar(s,"nine_palace")] :
          ["询问两全之法",() => show(who,L.needNine)],
        ["容我再想想",null]
      ])]);
    }
    return dialog(who,f.c4_star ? L.starAfter : f.c4_syq ? L.proposal : [...L.trace,...L.scholar],ops);
  }
  function teachByFavor(s) {
    if (s.fav.syq >= 60) teach("gf_sword_star");
    if (s.flags.dragonAnswer && s.fav.syq >= 90) teach("gf_misc_dragon_trap");
  }
  function chooseStar(s,choice) {
    const f = s.flags;
    if (f.c4Choice || f.c4_star || !f.yanmoDead || !f.c4_syq) return;
    if (choice === "nine_palace") {
      if (hasNine(s)) settleStar(choice);
      return;
    }
    f.c4Choice = choice; commit(); show("沈砚秋",choice === "guard_fire" ? L.challenge : L.seize);
  }
  function settleStar(choice) {
    const s = G.S, f = s.flags;
    if (f.c4_star) return;
    f.c4_star = choice; delete f.c4Choice;
    const both = choice === "nine_palace", took = choice === "take_fire";
    teach("gf_mage_starfall");
    if (!took) { gift("w_pojun"); A.fav("sxc",30); }
    else { s.xp = Math.floor(s.xp*.9); s.fav.sxc = -20; delete s.fav.sxc_s; }
    if (took || both) { gift("b_star_chart"); move("ma_thunder"); A.fav("syq",30); }
    else gift("b_yanqiu_flag");
    if (both) gift("b_copper_cane");
    commit(); show("炉火与星斗",both ? L.both : took ? L.taken : L.guard);
  }
  function smith(f) {
    const lost = f.c4_star === "take_fire", ops = [];
    if (!f.c4_yuwen) ops.push(["击退宇文家供奉",() => fight("guard","yuwen_guard",9,6)]);
    ops.push([G.S.ruyi>=5 ? "六阶鸿蒙 · 定海神珍" : "五阶混元金箍棒重铸",() => G.EQ.openRuyi()],["天工名器锻造",() => G.EQ.openForge()]);
    const lines = lost ? L.estranged : f.c4_yuwen ? L.hammer :
      [...(f.sxcSketch ? L.hammerOld : L.hammerNew),...L.hammerHelp];
    return dialog("石小锤",lines,ops,lost);
  }
  function furnace(s,f) {
    const who = "炉婆婆", ops = [];
    if (f.c4_yuwen && !f.firePact) ops.push(["接下守火之托",() => {
      f.firePact = 1; commit(); show(who,L.fire);
    }]);
    if (!f.lppLife) ops.push(["赠延寿灵丹 · 气血上限 +45",() => {
      if (f.lppLife) return;
      if (!bagCount(s,"shouyuan_dan")) return ui.toast("天机万宝拍卖行有延寿灵丹");
      f.lppLife = 1; bagAdd(s,"shouyuan_dan",-1); s.bonusHp = (s.bonusHp || 0) + 45;
      gift("b_copper_cane"); G.onPetChange(); P.hp = Math.min(P.maxHp,P.hp+45);
      A.fav("lpp",40); commit(); show(who,L.life);
    }]);
    if (!s.gf.gf_body_furnace) ops.push(["地火站桩洗髓",() => show(who,L.stance,[
      ["站桩四息",() => {
        P.vx = P.vz = P.medT = 0; stance = { x:P.x,z:P.z,t:4 };
        ui.toast("原地不动，守桩四息");
      }],leave
    ])]);
    return dialog(who,f.c4_yuwen ? L.lpp : L.oldFire,ops);
  }
  function wine(s,f) {
    const ops = s.gf.gf_gourd_heaven ? [] : [["论元婴剑丸",() => {
      if (s.realm < 13) return show("陆醉翁",L.wineEarly);
      teach("gf_gourd_heaven"); commit(); show("陆醉翁",L.heaven);
    }]];
    return dialog("陆醉翁",f.lzwSeaDone ? L.wineLate : L.wine,ops);
  }

  // 西域线允许先寻亡兄遗刀，情报、护送与寻亲各自只结算一次。
  function guide(f) {
    const ops = [];
    if (f.c4_dyq && !f.aguGuide) ops.push(["带我入白骨荒漠",() => {
      f.aguGuide = 1; commit(); show("阿古",L.guide);
    }]);
    if (!f.aguPact) ops.push(["替阿古寻亡兄弯刀",() => {
      f.aguPact = 1; commit(); show("阿古",L.brother);
    }]);
    if (f.aguBlade && !f.aguDone) ops.push(["归还亡兄弯刀",() => {
      if (f.aguDone) return;
      f.aguDone = 1; teach("gf_saber_flame"); A.fav("agu",35); A.give({coin:220,xp:350}); commit();
      show("阿古",L.returned);
    }]);
    return dialog("阿古",f.aguGuide ? L.guide : f.aguDone ? L.returned : L.brother,ops);
  }
  function letter(s,f) {
    return dialog("周执事",[...(f.linTruth ? L.witness : []),...(f.dk2_done ? L.token : []),...L.letter],[
      ["当众揭发，赴执事堂",() => {
        f.hanTrial = 1; commit(); show("周执事",L.trial);
      }],
      ["收金封口 · 周执事将失踪",() => {
        if (f.c4_han || f.hanTrial) return;
        f.c4_han = "bribed"; bagAdd(s,"han_ledger",-1); move("ma_shadow",2);
        A.give({coin:3000}); commit(); show("黄沙暗账",L.bribed);
      }]
    ],true);
  }

  // 三地阿萤共享同一份关系记录，不覆盖已结契的伴侣。
  function favorAy(fav,qy) { A.fav("ay",fav); A.qy("ay",qy); }
  function escape(s,f) {
    const ops = [["强斩金甲执律统领",() => fight("ay","tianji_cmd",9,10)]];
    if (s.moveArts.ma_maze || f.aySeaSaved || s.gf.gf_misc_star)
      ops.unshift(["迷踪智遁",() => rescue(f,true)]);
    return dialog("阿萤",[...(f.aySeaNight ? L.sea : f.ayDone ? L.coin : []),...L.ay],ops,true);
  }
  function rescue(f,smart) {
    if (f.ayCitySaved) return;
    f.ayCitySaved = 1; favorAy(30,15); move("ma_maze");
    if (smart) fx.sparkle(P.x,P.y+.9,P.z,0xc2ec88,26);
    commit(); show("阿萤",[...(smart ? L.evade : []),...L.escape]);
  }
  function reunion(s,f) {
    const ops = [];
    if (!f.ayGrandpaMet) return dialog("阿萤",L.escape,[],true);
    if (!f.ayEyeCured) ops.push(["以千年灵芝温养因果眼",() => {
      if (f.ayEyeCured) return;
      if (!bagCount(s,"millennium_zhi")) return ui.toast("天机万宝拍卖行有千年灵芝");
      bagAdd(s,"millennium_zhi",-1); f.ayEyeCured = 1; favorAy(30,15); move("ma_maze");
      if (!f.daolv && A.rel("ay").stage < 3) A.setStage("ay",3);
      commit(); show("阿萤",L.cured);
    }]);
    else if (!f.daolv) ops.push(["与阿萤结契 · 需好感90、情意45",() => {
      if (!f.ayEyeCured || f.daolv) return;
      if (s.fav.ay < 90 || A.rel("ay").qy < 45) return ui.toast("尚需与她叙话或赠礼");
      A.setStage("ay",4); A.daolv("ay"); gift("b_firefly_lamp"); commit(); show("阿萤",L.vow);
    }]);
    if (!f.ayDone) ops.push(["问起爷爷的辟雷古钱",() => {
      if (f.ayDone) return;
      f.ayWxzAsked = f.ayDone = 1; s.q.sq_ay = "done";
      A.fav("ay",18); A.give({xp:65,bag:{jiling:2}}); teach("gf_misc_firefly");
      commit(); show("阿萤",L.oldCoin);
    }]);
    // 沿用锁龙瀑布原来的接取与识棒回调，避免重复扣卦金或发放奖励。
    if (!s.ruyi || !f.aySawRuyi) {
      const old = oldStall(s,A).ops;
      for (const option of old) if (/^(求一卦|亮出潭底)/.test(option[0])) ops.push(option);
    }
    return dialog("阿萤",!f.ayEyeCured ? L.home : f.daolv ? L.reunion : L.bond,ops);
  }

  function defend(s,f) {
    const ops = [], fortified = f.zdcBody || f.zdcDone;
    if (!fortified && s.gf.gf_mage_turtle)
      ops.push(["布四象护门，护住大川",() => siege(true)]);
    ops.push([fortified ? "与大川并肩守城" : "无阵硬守 · 大川恐殉城",() => siege(false)]);
    return dialog("赵大川",f.zdcBody ? L.body : f.zdcDone ? L.built : L.mortal,ops,true);
  }
  function siege(array) {
    const f = G.S.flags;
    if (f.c4_tide || !fight("king","beast_king",0,18)) return;
    defended = f.zdcBody ? "body" : f.zdcDone ? "built" : array ? "array" : "mortal";
    if (defended === "built" || defended === "array") {
      P.shield = Math.min(P.maxHp,(P.shield || 0)+P.maxHp*.25);
      fx.ring(0,G.groundH(0,13)+.1,13,4.5,0xa5fcee,1.2);
    }
    for (const x of [-1.5,1.5]) {
      const crow = G.spawnFoe(-1,["fire_crow",x,17]);
      crow.summoned = true; crow.state = "chase"; crow.cd = 1.5;
    }
    ui.zone("狼烟回防",defended === "body" ? "大川横枪 · 金身破敌" :
      defended === "mortal" ? "守门人的誓言" : "四象锁阵 · 坚守城门");
  }
  function takeSpear(f) {
    if (f.tookSpear) return;
    f.tookSpear = 1; gift("w_shoumen_spear");
    if (f.c4_tide === "hero_zdc") {
      if (f.zdcBody) f.zdcPupil = 1;
      move("ma_bull"); A.fav("zdc",40);
    }
    commit();
  }
  function spots() {
    const s = G.S, f = s.flags, out = [];
    if (!f.chapter3 || event || stance) return out;
    const spot = (x,z,text,fn) => out.push({x,z,r:2.25,text,fn});
    switch (G.mapId) {
      case "tiangong":
        if (f.firePact && !f.yanmoDead)
          spot(0,-25,"引出炎魔",() => fight("flame","yanmo_boss",0,-23));
        if (f.c4Choice === "take_fire" && !f.c4_star)
          spot(0,-5,"强抽地火",() => show("炉婆婆",L.flameFight,[
            ["与守火人一战",() => fight("take","lpp_boss",0,-6.5)],leave
          ]));
        else if (!f.gotRuyiMat4 && !bagCount(s,"ruyi_mat4") && s.ruyi < 5)
          spot(0,-5,"采地心火髓",() => {
            if (f.gotRuyiMat4) return;
            f.gotRuyiMat4 = 1; A.give({bag:{ruyi_mat4:1}}); commit();
          });
        break;
      case "tianji":
        if (f.c4Choice === "guard_fire" && !f.c4_star)
          spot(0,23,"应战沈砚秋",() => fight("star","syq_boss",0,21));
        break;
      case "huangsha":
        if (f.aguGuide && !f.spyDead) spot(11,3,"截杀血煞密使",() => fight("spy","black_thug",12,3));
        else if (f.aguPact && !f.aguBlade) spot(11,3,"拾亡兄弯刀",() => {
          f.aguBlade = 1; commit(); show("流沙古魂",L.blade);
        });
        if (f.spyDead && !f.kuguDead) spot(20,-13,"闯血煞密窟",() => fight("kugu","kugu_gen",19,-12));
        break;
      case "sect":
        if (f.hanTrial && !f.c4_han) spot(0,-21.7,"当众揭账",() => show("韩崇",L.han,[
          ["诛杀叛宗魔长老",() => fight("han","hanchong_boss",0,-18)],leave
        ]));
        break;
      case "town":
        if (s.q.c4m4 === 2) spot(-4,16,"祭大川 · 拔枪",() => {
          takeSpear(f); show("守门人之墓",L.funeral);
        });
        break;
    }
    return out;
  }
  function onKill(foe) {
    if (foe !== event) return;
    const f = G.S.flags;
    event = null;
    switch (foe.event) {
      case "c4:guard":
        f.c4_yuwen = 1; A.fav("sxc",f.sxcSketch ? 24 : 12); ui.zone("供奉败退","去炉边找炉婆婆"); break;
      case "c4:flame":
        f.yanmoDead = f.gotRuyiMat4 = 1; A.give({bag:{ruyi_mat4:1,star_iron:1}});
        teach("gf_saber_flame"); break;
      case "c4:star": settleStar("guard_fire"); break;
      case "c4:take": settleStar("take_fire"); break;
      case "c4:ay": rescue(f,false); break;
      case "c4:thug": f.c4_dyq = 1; show("独眼老七",L.clue); break;
      case "c4:spy": f.spyDead = 1; show("白骨荒漠",L.spy); break;
      case "c4:kugu":
        f.kuguDead = 1; A.give({bag:{han_ledger:1}}); gift("w_huangsha_blades");
        show("血煞密窟",L.bones); break;
      case "c4:han":
        f.c4_han = "exposed"; A.contrib(280); A.give({coin:1100,xp:720});
        A.fav("zzs",40); show("周执事",L.exposed); break;
      case "c4:king":
        f.c4_tide = defended === "mortal" ? "martyr_zdc" : "hero_zdc";
        f.zdcFate = defended; defended = null;
        if (f.c4_tide === "martyr_zdc" && G.S.q.sq_zdc !== "done") delete G.S.q.sq_zdc;
        A.give({bag:{licang_tally:1}});
        ui.zone("兽潮退散",f.c4_tide === "hero_zdc" ? "赵大川在城门等你" : "守城卫赵大川殉城 · 遗枪立于南门外");
        break;
    }
  }

  function update(dt) {
    if (!stance) return;
    if (P.dead || P.fly || P.atkI >= 0 || P.hurtT > 0 || !at(stance.x,stance.z,.45)) {
      stance = null; ui.toast("站桩中断，可向炉婆婆再试"); return;
    }
    const old = Math.ceil(stance.t);
    stance.t -= dt;
    if (old !== Math.ceil(stance.t)) {
      fx.ring(P.x,P.y+.08,P.z,1.65,0xff8731,.45);
      if (stance.t > 0) ui.float("守桩 · " + Math.ceil(stance.t),{x:P.x,y:P.y+1.7,z:P.z},"info");
    }
    if (stance.t <= 0) {
      stance = null; teach("gf_body_furnace"); commit(); show("炉婆婆",L.furnace);
    }
  }
  return {talk,spots,onKill,reset,update,defending,hidden,sync,defense:() => defended};
}
