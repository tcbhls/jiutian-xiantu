import { createProgression, graduateSave, sandbox, setArts, stockGear } from "./dev-progression.js";
import { MAPS } from "./world.js";
import { MOYUAN } from "./map-moyuan.js";
import { MOVE_ARTS } from "./movement-arts.js";
import { SPECIAL_WEAPONS } from "./special-weapons.js";
import { ARMOR_SETS, isSetFull, DEFAULT_GEAR } from "./armor-sets.js";
// 开发期内置可视化【天道调试台（GM 面板）】：一键跳章节节点、六流派与如意棒 1~6 阶秒切、全地标瞬移、无敌/零CD/昼夜切换、召唤 Boss 木桩与三槽快照。
// 呼出方式：① 右上角「调试」按钮；② 键盘 `~`（反引号）或 `F2`；③ 连点左上角主角头像 3 次（即使隐藏了按钮也可随时唤出）。
import { REALMS, FOES } from "./data.js";
import { DAY_LEN } from "./daytime.js";
import { ITEMS, bagAdd } from "./items.js";
import { EQUIP, styleForWeapon, ensureEquip, grantGear } from "./equip.js";
import { GONGFA } from "./gongfa.js";
import { RUYI_STAGES } from "./ruyi.js";
import { sectInit } from "./sect.js";

const SNAP_KEY = "jt3d.dev.snaps.v1";
const HIDE_BTN_KEY = "jt3d.dev.hideBtn";

/* ---------- 高频剧情测试检查点预设（免重头过剧情） ---------- */
function buildPreset(G, id) {
  if (id==="sandbox_all") return graduateSave(G);
  if (id==="ch5_start" || id==="ch5_war") {
    const war=id==="ch5_war",s=buildPreset(G,"ch4_tide");
    Object.assign(s,{realm:war?20:17,map:war?"sect":"town",x:1.55,z:war?13.1:-4.5,ruyi:war?6:5});
    Object.assign(s.q,{c4m4:"done",sq_lsn:"done"});
    Object.assign(s.flags,{chapter4:1,gate_化神:1,c4_tide:"hero_zdc",dk2_done:"cover",c3_bond:"friend",c3_kun:"saved"});
    s.bag.licang_tally=1;
    if (war) Object.assign(s.flags,{c5Core:1,c5Li:"law",c5Seals:7,c5Pact:1,zfyMet:1});
    ensureEquip(s); return s;
  }
  if (id === "ch4_start" || id === "ch4_tide") {
    const siege = id === "ch4_tide", s = buildPreset(G,"ch3_boss");
    Object.assign(s,{ realm:siege ? 16 : 12, xp:2500, ruyi:siege ? 5 : 4,
      map:siege ? "town" : "penglai", x:0, z:siege ? 12 : 18 });
    Object.assign(s.q,{c3m1:"done",c3m2:"done",c3m3:"done",c3m4:"done",c4m1:0});
    Object.assign(s.flags,{chapter3:1,gate_金丹:1,fly:1,penglaiOpen:1,gotRuyiMat3:1});
    s.bag.blood_nail = 1;
    if (siege) {
      Object.assign(s.q,{c4m1:"done",c4m2:"done",c4m3:"done",c4m4:0});
      Object.assign(s.flags,{gate_元婴:1,c4_star:"nine_palace",c4_han:"exposed",
        c4_yuwen:1,yanmoDead:1,c4_dyq:1,kuguDead:1,zdcBody:1,zdcDone:1,ninePalaceLore:1});
      stockGear(s); setArts(s,3); grantGear(s,"w_ruyi",true);
      s.eq.a="a_zhenyue"; s.eq.b="b_taiji_mirror";
    }
    ensureEquip(s); return s;
  }
  const S = G.newSave();
  S.coin = 600; S.pot = 5;
  const unlockBasicMats = () => { S.herb = 12; S.bag = { redherb: 10, iron: 10, copper: 10, iceiron: 10, core1: 6, core2: 4, jiling: 4, peiyuan: 3, cuiti: 2, pojing: 2, wine: 3 }; };

  if (id === "ch1_start") {
    // 档1：刚进青云镇（凡人开局）
    S.x = 0; S.z = 3.2;
  } else if (id === "ch1_mid") {
    // 档2：第一章中段（已引气入体+见云裳，立于东岸锁龙瀑寒潭前，秒测拔金箍棒与全镇支线）
    S.realm = 2; S.xp = 40; S.q = { m1: "done", m2: "done", m3: "done", m4: 0 };
    S.flags = { ycs: 1, gotS2: 1 }; S.count = { wolf: 5 };
    S.map = "town"; S.x = 18.8; S.z = 38.5; unlockBasicMats();
  } else if (id === "ch1_boss") {
    // 档3：第一章决战（炼气圆满，手持二阶赤铜盘龙棒，直达南坡劫修营地厉坤门前）
    S.realm = 4; S.xp = 120; S.q = { m1: "done", m2: "done", m3: "done", m4: 0, sq_ruyi: "done" };
    S.flags = { ycs: 1, gotS2: 1, sxcIdRuyi: 1, art_rod: 1, gotRuyiMat1: 1 };
    S.ruyi = 2; ensureEquip(S); grantGear(S, "w_ruyi", true); grantGear(S, "w_qingfeng", false); grantGear(S, "a_hunt_armor", true);
    S.map = "town"; S.x = 0; S.z = 50.5; unlockBasicMats();
  } else if (id === "ch2_join") {
    // 档4：第二章初入青云宗（已斩厉坤入外门，立于青云山演武坪，测武沧/石小锤/莫守拙/丹房/暗账）
    S.realm = 4; S.xp = 200;
    S.q = { m1: "done", m2: "done", m3: "done", m4: "done", c2m1: "done", c2m2: 0, sq_ruyi: "done" };
    S.flags = { ycs: 1, gotS2: 1, bossDead: 1, chapter1: 1, sxcIdRuyi: 1, art_rod: 1, gotRuyiMat1: 1 };
    const sc = sectInit(S); sc.joined = 1; sc.rank = 1; sc.st = 80; sc.sc = 80;
    S.ruyi = 2; ensureEquip(S); grantGear(S, "a_sect_robe", true); grantGear(S, "w_ruyi", true);
    S.map = "sect"; S.x = -8.6; S.z = 4.0; unlockBasicMats();
  } else if (id === "ch2_climax") {
    // 档5：第二章问剑台 & 后山前夜（筑基初期·内门弟子，配三阶如意金箍棒，测切磋秦烈/拜师清虚/子夜闯剑冢沈墨）
    S.realm = 5; S.xp = 100;
    S.q = { m1: "done", m2: "done", m3: "done", m4: "done", c2m1: "done", c2m2: "done", c2m3: 0, sq_ruyi: "done" };
    S.flags = { ycs: 1, gotS2: 1, bossDead: 1, chapter1: 1, ironDead: 1, sxcIdRuyi: 1, art_rod: 1, gotRuyiMat1: 1, gotRuyiMat2: 1, fly: 1 };
    const sc = sectInit(S); sc.joined = 1; sc.rank = 2; sc.st = 220; sc.sc = 180;
    S.ruyi = 3; ensureEquip(S); grantGear(S, "a_zixiao_robe", true); grantGear(S, "w_ruyi", true); grantGear(S, "b_jade", true);
    S.map = "sect"; S.x = 0; S.z = -3.2; unlockBasicMats();
  } else if (id === "ch3_sea" || id === "ch3_reef" || id === "ch3_boss") {
    const reef = id === "ch3_reef", boss = id === "ch3_boss";
    S.time = 300; S.clock = DAY_LEN * (reef || boss ? .82 : .32); S.realm = boss ? 12 : 9;
    S.hp = S.mp = 999; S.pot = 12; S.coin = 1600;
    S.map = reef ? "penglai" : "sea"; S.x = reef ? 0 : boss ? -10 : 7; S.z = reef ? 10.5 : boss ? 21 : 2.5;
    S.q = { m1:"done",m2:"done",m3:"done",m4:"done",c2m1:"done",c2m2:"done",c2m3:"done",c2m4:"done",c3m1:reef || boss ? "done" : 0 };
    S.flags = { chapter1:1,chapter2:1,fly:1,gate_金丹:1,ycs:1,bossDead:1,smDead:1,master:1,gotS2:1,gotS3:1,
      duelWon:1,cellarMet:1,art_sword:1,art_mage:1,art_rod:1,art_body:1 };
    unlockBasicMats(); Object.assign(sectInit(S),{joined:1,rank:2,st:260,sc:180});
    S.ruyi = 3; ensureEquip(S);
    for (const item of ["w_hanyu","w_chitong_saber","w_peach_staff","w_zhu_gourd","w_iron_fist","a_sect_robe"]) grantGear(S,item,item === "w_hanyu" || item === "a_sect_robe");
    if (reef || boss) {
      Object.assign(S.flags,{seaArrived:1,c3_stele:1,penglaiOpen:1,c3_metYcs:1});
      Object.assign(S.bag,{c3_rubbing:1,blood_chisel:1});
      Object.assign(S.q,{c3m2:"done",c3m3:boss ? "done" : 1});
    }
    if (boss) { S.flags.c3_reef = "array"; S.q.c3m4 = 0; S.bag.penglai_token = 1; S.gf.gf_sword_tide = 1; }
  }
  return S;
}

/* ---------- 全地图核心测试传送点 ---------- */
const CH3_PRESETS = [
  ["ch5_start","第五章开篇·魔渊问债","醉仙楼前，携厉沧血符问三十年旧案"],
  ["ch5_war","第五章决战·血祭青云","山门擂鼓 · 三眼尽断、盟友齐聚、六阶鸿蒙棒"],
  ["ch4_start","第四章开篇·三城追源","金丹圆满，携血钉自蓬莱任择三城，或先渡元婴劫"],
  ["ch4_tide","第四章高潮·兽潮回防&全神兵身法体验","赵大川体修线 · 九宫双全 · 全神兵、五阶混元棒及六门化境身法"],
  ["ch3_sea","第三章 · 初抵望潮镇","守祠人、阿萤、季无涯与退潮石阶"],
  ["ch3_reef","第三章 · 蓬莱护礁战与温泉前","直接守阵触发温泉；巡阵或拜访钓叟可保全渔村"],
  ["ch3_boss","第三章 · 黑潮秘境决战前","直入第五层，测试双阶段与鲲鹏抉择"]
];
const TELEPORTS = [
  { n: "青云镇 · 醉仙楼前", map: "town", x: 1.2, z: -2.8 },
  { n: "青云镇 · 东街阿萤卦摊", map: "town", x: 6.4, z: 9.5 },
  { n: "青云镇 · 王记铁铺(石小锤/王铁山)", map: "town", x: -8.6, z: -1.2 },
  { n: "青云镇 · 后巷酒剑仙地窖", map: "town", x: -6.2, z: -5.4 },
  { n: "青云镇 · 东北黑石小院", map: "town", x: 4.5, z: -8.2 },
  { n: "青云镇 · 西墙夜半鬼市", map: "town", x: -11.6, z: 2.2, night: 1 },
  { n: "青云镇 · 东岸锁龙瀑寒潭(拔金箍棒)", map: "town", x: 19.4, z: 38.6 },
  { n: "青云镇 · 西北猎户矿棚与赤火岩缝", map: "town", x: -20.8, z: 14.5 },
  { n: "青云镇 · 溪北翻倒药车", map: "town", x: 7.5, z: 28.2 },
  { n: "青云镇 · 观云灵台(云裳)", map: "town", x: 13.5, z: 26.5 },
  { n: "青云镇 · 南坡劫修营地(厉坤)", map: "town", x: 0, z: 51.0 },
  { n: "青云山 · 山门广场(陆小川)", map: "sect", x: 0, z: 10.5 },
  { n: "青云山 · 演武坪(武沧/山上石小锤)", map: "sect", x: -8.8, z: 3.8 },
  { n: "青云山 · 问剑台(秦烈/清虚真人)", map: "sect", x: 0, z: -3.5 },
  { n: "青云山 · 外门大殿(严正清/任务榜)", map: "sect", x: 0, z: -20.0 },
  { n: "青云山 · 灵药圃与丹房(葛老/纪霜)", map: "sect", x: 12.2, z: -6.5 },
  { n: "青云山 · 临崖论道亭(莫守拙)", map: "sect", x: 16.5, z: -17.8 },
  { n: "青云山 · 后山荒废洞府(林远遗札)", map: "sect", x: 12.5, z: -40.4, night: 1 },
  { n: "青云山 · 后山剑冢(沈墨/龙煞金髓)", map: "sect", x: 0, z: -48.5, night: 1 },
  { n:"天机城 · 观星台",map:"tianji",x:0,z:11 },
  { n:"天工城 · 地火桥",map:"tiangong",x:0,z:11 },
  { n:"血煞魔渊 · 断魂关",map:"moyuan",x:0,z:20 },
  { n:"血煞魔渊 · 柳氏旧阵堂",map:"moyuan",x:MOYUAN.bones[0],z:MOYUAN.bones[1] },
  { n:"血煞魔渊 · 血雾祭坛",map:"moyuan",x:MOYUAN.altar[0],z:MOYUAN.altar[1] },
  { n:"云顶洞府 · 归云阵",map:"abode",x:0,z:7.8 },
  { n:"黄沙城 · 鬼灯巷",map:"huangsha",x:-13,z:9 },
  { n:"蓬莱 · 仙岛渡口",map:"penglai",x:0,z:22 },
  { n:"蓬莱 · 沧海殿",map:"penglai",x:0,z:-10.5 },
  { n:"蓬莱 · 听潮崖",map:"penglai",x:-15.5,z:-5,night:1 },
  { n:"蓬莱 · 钓叟孤礁",map:"penglai",x:18.2,z:9.5 },
  { n:"蓬莱 · 季小满坊市",map:"penglai",x:9.5,z:-3.5 },
  { n:"蓬莱 · 海眼温泉",map:"penglai",x:-14,z:-24.5 },
  { n:"蓬莱 · 南岸护礁",map:"penglai",x:0,z:10.5,night:1 },
  { n:"东海 · 怒潮礁",map:"sea",x:20.5,z:16.5 },
  { n: "东海 · 望潮镇栈桥", map: "sea", x: 7.0, z: 2.5 },
  { n: "东海 · 海中灵礁(四阶定海铁髓)", map: "sea", x: -8.6, z: 18.8 }
];

export function createDevTools(G) {
  const dev = { god: false, infMp: false, fast: false, touchUi: false };
  const growth=createProgression(G,dev);

  // 创建右上角「调试」按钮，并绑定快捷键与头像三连击唤醒
  const menuBtn = document.getElementById("btn-menu");
  const gmBtn = document.createElement("button");
  gmBtn.id = "btn-gm";
  gmBtn.className = "pn dark";
  gmBtn.textContent = "调试";
  menuBtn?.before(gmBtn);
  const syncBtnVis = () => { gmBtn.classList.toggle("hide", localStorage.getItem(HIDE_BTN_KEY) === "1"); };
  syncBtnVis();

  gmBtn.addEventListener("click", () => { if (G.isPlay()) openDev(0); });

  // 左上角头像连点 3 次随时唤醒调试台（手机端即使隐藏了按钮也能呼出）
  let tapCnt = 0, tapTimer = 0;
  const faceEl = document.getElementById("face");
  if (faceEl) {
    faceEl.style.pointerEvents = "auto";
    faceEl.addEventListener("pointerdown", () => {
      const now = Date.now();
      tapCnt = now - tapTimer < 600 ? tapCnt + 1 : 1;
      tapTimer = now;
      if (tapCnt >= 3) { tapCnt = 0; localStorage.removeItem(HIDE_BTN_KEY); syncBtnVis(); if (G.isPlay()) openDev(0); }
    });
  }

  // 键盘 `~` (Backquote) 或 F2 秒开关调试台
  window.addEventListener("keydown", (e) => {
    if (e.code === "Backquote" || e.code === "F2") {
      e.preventDefault();
      if (!G.isPlay()) return openTitlePresets();
      if (G.ui.panelOpen && G.ui.panel.querySelector("[data-gm]")) { G.ui._isDev = false; G.ui.closePanel(); }
      else openDev(0);
    }
  });

  function loadSnaps() { try { return JSON.parse(localStorage.getItem(SNAP_KEY) || "{}"); } catch (_) { return {}; } }
  function saveSnaps(o) { try { localStorage.setItem(SNAP_KEY, JSON.stringify(o)); } catch (_) {} }

  async function applyPreset(id, label) {
    G.ui._isDev = false; G.ui.closePanel();
    if (G.ui.dlgOpen) G.ui.closeTalk(true);
    const tEl = document.getElementById("title"); if (tEl) tEl.style.visibility = "";
    const s = buildPreset(G, id);
    s.hp = 9999; s.mp = 9999;
    await G.begin(s);
    if (G.S === s && id === "ch3_boss") await G.DG.previewTideBoss();
    // 自动收起开局旁白，直接进入可操控状态
    if (G.S !== s) return;
    if (s.time < 1 && G.ui.dlgOpen) G.ui.closeTalk(true);
    G.ui.toast("已载入调试节点 · " + label);
  }

  /** 标题界面直达节点选择器 */
  function openTitlePresets() {
    const tEl = document.getElementById("title");
    if (tEl) tEl.style.visibility = "hidden"; // 打开选关面板时隐藏底层标题大字避免重影
    const acts = [];
    const presets = [
      sandbox,
      ["ch1_start", "🌱 开局 · 初入青云镇", "凡人初始状态，测试开局流程与东街阿萤首卦"],
      ["ch1_mid", "🌊 第一章中段 · 寒潭拔棒前", "炼气中期，立于锁龙瀑寒潭前，秒测拔棒与全镇支线"],
      ["ch1_boss", "🔥 第一章决战 · 厉坤营地前", "炼气圆满+二阶盘龙棒，直达南坡营地门口测 Boss"],
      ["ch2_join", "⛰️ 第二章入门 · 青云山演武坪", "刚入青云外门，秒测山上石小锤/演武/论道/丹房/暗账"],
      ["ch2_climax", "⚔️ 第二章高潮 · 问剑台与后山", "筑基初期+三阶如意金箍棒，测切磋秦烈/拜师/夜闯剑冢"],
      ...CH3_PRESETS
    ];
    let body = `<p><small>开发期免重跑剧情：点击任一节点直接建档切入（随时可在游戏右上角「调试」或按 <b>~ / F2</b> 切换流派、瞬移、开无敌）。</small></p>`;
    presets.forEach(([id, title, desc], k) => {
      acts.push(() => applyPreset(id, title));
      body += `<div class="li"><div><b>${title}</b><br><small>${desc}</small></div><button class="op" data-i="${k}">直入</button></div>`;
    });
    const dismiss = () => { if (tEl) tEl.style.visibility = ""; G.ui.closePanel(); };
    G.ui.openPanel("⚡ 天道调试 · 选关直入", body, [["返回标题", dismiss]], null, acts, { dismiss });
  }

  /** 游戏内 5 标签完整调试台 */
  function openDev(tab = 0) {
    const S = G.S, P = G.P; if (!S || G.busy()) return;
    const refreshing=G.ui.panelOpen && G.ui.panel.querySelector("[data-gm]");
    G.sfx.open();
    const tabNames = ["跳章节点", "流派神兵", "全图瞬移", "作弊木桩", "快照存档"];
    const tabs = tabNames.map((n, i) => [n, () => {
      openDev(i); G.ui.panel.querySelector(".body").scrollTop=0;
    }, tab === i]);
    const acts = [];
    let body = "";
    const addBtn = (label, desc, fn, btnText = "执行", hi = false) => {
      const k = acts.length; acts.push(fn);
      body += `<div class="li"><div><b>${label}</b>${desc ? `　<small>${desc}</small>` : ""}</div><button class="op${hi ? " on" : ""}" data-i="${k}">${btnText}</button></div>`;
    };

    function chip(label,action,on=false,description="",style="") {
      const k=acts.push(()=>{if(G.S===S) return action();})-1;
      // 工具条用短签，悬停与读屏保留完整动作（尤其区分原地解锁和切换存档）。
      const hint=description ? ` title="${description}" aria-labelledby="gm-action-${k}"` : "";
      const detail=description ? `<span id="gm-action-${k}" hidden>${description}</span>` : "";
      return `<button class="op${on?" on":""}" style="min-width:0;text-align:center;padding:.24em .36em;${style}" data-i="${k}"${hint}>${label}${detail}</button>`;
    }
    const refresh=action=>()=>{ action(); openDev(tab); };
    const grid=(cols,buttons,cls="")=>'<div class="'+cls+'" style="display:grid;grid-template-columns:repeat('+cols+',minmax(0,1fr));gap:.3em;margin-bottom:.3em">'+buttons.join("")+'</div>';
    const free=growth.isFree();
    body+=grid(4,[
      chip("🌟全解锁",refresh(()=>growth.unlockAll()),false,"原地一键全解锁（保留当前地图与剧情现场）",
        "background:linear-gradient(#ffe79d,#e2ae55);color:#442810;border-color:#87521b;font-weight:bold"),
      chip("🔓自由养成:"+(free?"开":"关"),refresh(()=>growth.setFree()),free,"无限制自由养成模式 · "+(free?"已开启":"已关闭")),
      chip("📖功法1重",refresh(()=>growth.train(1)),false,"全功法/身法解锁为 1 重"),
      chip("✨全满3重",refresh(()=>growth.train(3)),false,"全功法/身法一键直满 3 重化境")
    ],"gm-tools");
    const launch=fn=>()=>{ G.ui._isDev=false; fn(); };
    if(free) body+=grid(4,[chip("神兵谱",launch(()=>G.EQ.openRuyi())),chip("锻造",launch(()=>G.EQ.openForge())),
      chip("炼丹",launch(()=>G.PANELS.openAlchemy())),chip("宝库",launch(()=>G.PANELS.openTreasury()))],"gm-tools");
    if (tab === 0) {
      body+='<div class="gm-fate">'+G.ZW.devPanel(acts,()=>openDev(0))+'</div>';
      body += '<p><small>切入节点会重建进度，建议先在「快照存档」中留档。</small></p>';
      addBtn(sandbox[1],sandbox[2],()=>applyPreset(sandbox[0],sandbox[1]),"切入",true);
      addBtn("🌱 开局 · 初入青云镇", "凡人初始状态，测新手引导与阿萤卦摊", () => applyPreset("ch1_start", "初入青云镇"), "切入");
      addBtn("🌊 第一章中段 · 锁龙寒潭拔棒前", "炼气中期，直达东岸瀑布寒潭，测拔乌铁杆与全镇支线", () => applyPreset("ch1_mid", "第一章中段"), "切入");
      addBtn("🔥 第一章决战 · 南坡厉坤营地前", "炼气圆满+二阶赤铜盘龙棒，直面首领厉坤", () => applyPreset("ch1_boss", "第一章决战"), "切入");
      addBtn("⛰️ 第二章入门 · 青云山演武坪", "已入青云外门，测山上石小锤/武沧/莫守拙/丹房/暗账迷云", () => applyPreset("ch2_join", "第二章入门"), "切入");
      addBtn("⚔️ 第二章高潮 · 问剑台与子夜剑冢", "筑基初期+内门+三阶如意金箍棒，测秦烈切磋与剑冢沈墨", () => applyPreset("ch2_climax", "第二章高潮"), "切入");
      for (const [id,title,desc] of CH3_PRESETS) addBtn(title,desc,() => applyPreset(id,title),"切入");
    }

    if (tab === 1) {
      body+='<p><b class="tag">六门身法 · 点击切换并指定重数</b></p>';
      for(const [id,d] of Object.entries(MOVE_ARTS)) {
        const on=S.moveSlot===id, lv=S.moveArts[id]||1;
        body+=grid(4,[chip(d.n,refresh(()=>growth.movement(id,lv)),on),
          ...[1,2,3].map(n=>chip(["","一重","二重","三重"][n],refresh(()=>growth.movement(id,n)),S.moveArts[id]===n))]);
      }
      body += `<p><b class="tag">如意金箍棒 · 六阶形态一键秒切</b> <small>（实时刷新3D外观、普攻动作与Q/E神通）</small></p>`;
      [1, 2, 3, 4, 5, 6].forEach((stg) => {
        const d = RUYI_STAGES[stg], cur = S.eq.w === "w_ruyi" && S.ruyi === stg;
        addBtn(`第 ${stg} 阶 · ${d.n}`, `动作:${d.look.atkStyle}${d.look.earPin ? "(脱战藏耳)" : ""} · Q《${d.q.n}》 · E《${d.e.n}》`, () => {
          S.ruyi = stg; S.flags.art_rod = 1;
          ensureEquip(S); grantGear(S, "w_ruyi", true);
          P.cd1 = P.cd2 = P.cd3 = 0; G.onEquipChange(); P.mp = P.maxMp; G.refreshHud();
          G.ui.toast(`已切换至第 ${stg} 阶 · 【${d.n}】`); openDev(1);
        }, cur ? "当前" : "切换", cur);
      });
      body += '<p><b class="tag">十大传世特殊神兵一键秒切试招</b></p>';
      for (const w of Object.values(SPECIAL_WEAPONS)) {
        const on = S.eq.w === w.id;
        addBtn(w.gear.n, w.n + " · Q《" + w.q.n + "》 · E《" + w.e.n + "》", () => {
          grantGear(S, w.id, true); G.onEquipChange();
          P.cd1 = P.cd2 = P.cd3 = 0; P.mp = P.maxMp; G.refreshHud();
          G.ui.toast("器灵觉醒 · " + w.n); openDev(1);
        }, on ? "当前" : "试招", on);
      }
      // v2.0《黑神话》式主题套装：一键穿齐 + 联动神兵（齐套觉醒试招）；上方神兵按钮保持原套装 = 单持试招
      body += '<p><b class="tag">八大主题套装 · 一键穿齐觉醒试招</b> <small>（齐套解放神兵隐藏绝技）</small></p>';
      for (const [setId, set] of Object.entries(ARMOR_SETS)) {
        const full = isSetFull(S, EQUIP, setId) && S.eq.w === set.weapon;
        addBtn(`${set.n}（${set.pieces.length} 件）`, `联动 ${EQUIP[set.weapon]?.n || set.weapon} · 齐套解放 ${set.unlock.toUpperCase()}《${set.unlockName}》`, () => {
          if (set.weapon === "w_ruyi") { S.ruyi = Math.max(S.ruyi || 0, 3); S.flags.art_rod = 1; }
          for (const id of set.pieces) { grantGear(S, id, false); S.eq[EQUIP[id].slot] = id; }
          grantGear(S, set.weapon, true);
          P.cd1 = P.cd2 = P.cd3 = 0; G.onEquipChange(); P.mp = P.maxMp; G.refreshHud();
          G.ui.toast("齐套觉醒 · " + set.n); openDev(1);
        }, full ? "已穿齐" : "穿齐", full);
      }
      addBtn("卸下全部套装 · 回到散修三件", "头冠/下裳/鞋履回到默认，衣甲回到粗布道袍，法宝卸下", () => {
        for (const k in DEFAULT_GEAR) S.eq[k] = DEFAULT_GEAR[k];
        S.eq.a = S.sect?.joined ? "a_sect_robe" : "a_cloth"; S.eq.b = null;
        G.onEquipChange(); G.refreshHud(); G.ui.toast("已卸下套装"); openDev(1);
      }, "卸下");      body += '<p><b class="tag">其余五大流派毕业武器秒切</b></p>';
      for (const [wid, title] of [
        ["w_hanyu", "剑修(四段剑诀) · 二阶【寒玉剑】"],
        ["w_chitong_saber", "刀修(四段破军重刀) · 二阶【赤铜战刀】"],
        ["w_zijin_gourd", "养剑葫(4段剑指) · 二阶【紫金养剑葫】"],
        ["w_leizhu", "纯法修(两段玄法) · 二阶【紫霄雷灵杖】"],
        ["w_fuchen", "纯法修(四段云帚) · 二阶【太清拂尘】"],
        ["w_jingang", "体修(5段拳肘腿) · 二阶【金刚镇岳腕】"]
      ]) {
        const cur = S.eq.w === wid, it = EQUIP[wid], style = styleForWeapon(wid);
        addBtn(title, style.desc, () => {
          S.flags["art_" + it.style] = 1;
          if (!S.gf) S.gf = {};
          // 调试切换流派武器时，仅同步解锁该流派自身的功法（不跨界乱塞其他兵刃功法）
          for (const gk of Object.keys(GONGFA)) if (GONGFA[gk].school === it.style) S.gf[gk] = Math.max(S.gf[gk] || 0, 2);
          grantGear(S, wid, true); P.cd1 = P.cd2 = P.cd3 = 0; G.onEquipChange(); P.mp = P.maxMp; G.refreshHud();
          G.ui.toast(`已切换修行路线 · ${style.n}（${it.n}）`); openDev(1);
        }, cur ? "当前" : "换装", cur);
      }
      addBtn("📖 一键领悟并圆满全部功法 + 打开【功法】配招页", "解锁全功法三重圆满与六系真解（仍严格按当前手持兵刃校验专器技能与通用技）", () => {
        growth.train(3);
        G.ui._isDev = false; G.openMenu("功法");
      }, "全满配招", true);
      const eqTotal = Object.keys(EQUIP).length;
      addBtn(`🎁 一键收入全游戏 ${eqTotal} 件武器/神兵/护具/法器 + 御剑飞行`, "解锁全部传世神兵、衣甲外观、悬浮法器与御剑飞行", () => {
        stockGear(S); S.flags.fly=1;
        G.onEquipChange(); P.hp = P.maxHp; P.mp = P.maxMp; G.refreshHud();
        G.ui.toast(`全部 ${eqTotal} 件装备与御剑神通已收入囊中！`); openDev(1);
      }, "收齐装备");
    }

    if (tab === 2) {
      body += `<p><small>点击任意地点直接跨图瞬移（带“夜”字地标会自动帮你调至夜间以触发鬼市/后山结界）。</small></p>`;
      for (const tp of TELEPORTS) {
        addBtn(tp.n, tp.night ? "传送并自动切至子夜时分" : `坐标 (${tp.x}, ${tp.z})`, async () => {
          G.ui._isDev = false; G.ui.closePanel(); if (G.ui.dlgOpen) G.ui.closeTalk(true);
          if (tp.map==="abode") (S.dev ||= {}).homeAccess=true;
          if (!growth.unlocked()) {
            if (tp.map === "sect") S.flags.chapter1 = 1;
            if (tp.map === "sea") { S.flags.chapter1 = 1; S.flags.chapter2 = 1; S.flags.seaArrived = 1; }
            if (tp.map==="moyuan") Object.assign(S.flags,{chapter1:1,chapter2:1,chapter3:1,chapter4:1,fly:1});
            if (["tianji","tiangong","huangsha"].includes(tp.map)) Object.assign(S.flags,{chapter1:1,chapter2:1,chapter3:1,fly:1});
            if (tp.map === "penglai") { S.flags.chapter1 = 1; S.flags.chapter2 = 1; S.flags.penglaiOpen = 1; }
          }
          if (tp.night) { const curDay = Math.floor(S.clock / DAY_LEN); S.clock = (curDay + 0.82) * DAY_LEN; }
          if (!await G.travel(tp.map,{x:tp.x,z:tp.z,face:Math.PI})) return;
          G.ui.toast("已瞬移至 · " + tp.n);
        }, "瞬移");
      }
      body += `<p style="margin-top:.7em"><b class="tag">秘境直入测试</b></p>`;
      for (const [dgId, dgName] of [["puppet", "试炼秘境 · 机关傀儡窟"], ["tide", "东海秘境 · 幽冥黑潮渊"]]) {
        addBtn(dgName, "直接进入秘境第 1 层测试战斗", () => {
          G.ui._isDev = false; G.ui.closePanel();
          if (dgId === "puppet") sectInit(S).joined = 1;
          if (dgId === "tide") { bagAdd(S, "penglai_token", 1); if (S.q.c3m4 == null) S.q.c3m4 = 0; }
          P.combat = 0; G.enterDungeon(dgId);
        }, "进入");
      }
    }

    if (tab === 3) {
      body += `<p><b class="tag">实时调试开关</b></p>`;
      addBtn(`🛡️ 无敌锁血模式：${dev.god ? "【已开启】" : "关闭"}`, "开启后免疫一切受击伤害，安心观察 Boss 招式与对话", () => { dev.god = !dev.god; openDev(3); }, dev.god ? "已开" : "开启", dev.god);
      addBtn(`⚡ 无限灵力 & 技能零冷却：${dev.infMp ? "【已开启】" : "关闭"}`, "Q / E / 五雷咒 / 闪身无限连发，爽快测试技能特效", () => { dev.infMp = !dev.infMp; openDev(3); }, dev.infMp ? "已开" : "开启", dev.infMp);
      addBtn(`👟 2.5 倍神行移速：${dev.fast ? "【已开启】" : "关闭"}`, "跑图巡检地图建模细节快人一步", () => { dev.fast = !dev.fast; openDev(3); }, dev.fast ? "已开" : "开启", dev.fast);
      addBtn(`📱 电脑端强制显示手机触屏摇杆 UI：${dev.touchUi ? "【显示】" : "自动"}`, "在电脑浏览器上直观检查手机触屏按键位置", () => {
        dev.touchUi = !dev.touchUi;
        document.getElementById("pad")?.classList.toggle("force-touch", dev.touchUi);
        if (dev.touchUi) document.getElementById("pad").style.display = "block"; else document.getElementById("pad").style.display = "";
        openDev(3);
      }, dev.touchUi ? "已显" : "显示", dev.touchUi);

      body += `<p style="margin-top:.7em"><b class="tag">数值、境界与昼夜调控</b></p>`;
      addBtn("🌞 切换至【正午白昼】 / 🌙 切换至【子夜】", "一键切换昼夜，免打坐苦等鬼市货郎、古井异响与后山结界", () => {
        const d = Math.floor(S.clock / DAY_LEN), frac = (S.clock / DAY_LEN) - d;
        S.clock = (d + (frac > 0.65 || frac < 0.15 ? 0.35 : 0.82)) * DAY_LEN;
        G.ui.toast(frac > 0.65 || frac < 0.15 ? "已切至正午白昼" : "已切至子夜时分"); openDev(3);
      }, "切昼夜");
      addBtn(`⬆️ 提升一重境界（当前：${REALMS[S.realm].n}）`, "突破至下一重境界并回满状态", () => {
        growth.realm(S.realm+1); openDev(3);
      }, "升境");
      body+='<p><b class="tag">境界直选 · 可升可降</b></p>';
      for(const group of ["凡人","炼气","筑基","金丹","元婴","化神"]) {
        body+=grid(4,REALMS.flatMap((r,i)=>r.n.startsWith(group) ? [chip(r.n,refresh(()=>growth.realm(i)),i===S.realm)] : []));
      }
      addBtn("💰 补满物资包（灵石+2000 · 贡献+300 · 全矿草丹药奇物+10）", "所有锻造、炼丹、赠礼、金箍棒升级材料一次备齐", () => {
        S.coin += 2000; S.pot += 10; const sc = sectInit(S); sc.st += 300; sc.sc += 300;
        for (const k of Object.keys(ITEMS)) if (ITEMS[k].cat !== "b") bagAdd(S, k, 10);
        G.refreshHud(); G.ui.toast("灵石、贡献与全材料已补满！"); openDev(3);
      }, "补满");

      body += `<p style="margin-top:.7em"><b class="tag">召唤木桩 / 首领到面前试招</b></p>`;
      const summons=new Map([["puppet","木桩傀儡（耐打低攻）"],["alpha","精英·狼王"],["boss","第一章首领·厉坤"],
        ["ironpuppet","第二章·内门铁甲傀儡"],["shenmo","第二章首领·黑鳞沈墨"]]);
      for(const [id,d] of Object.entries(FOES)) if(d.boss && !summons.has(id)) summons.set(id,d.n);
      for (const [fk, fn] of summons) {
        if (!FOES[fk]) continue;
        addBtn(`召唤 · ${fn}`, "刷在角色正前方 3.5 米处测试伤害与破招", () => {
          G.ui._isDev = false; G.ui.closePanel();
          const tx = P.x + Math.sin(P.face) * 3.5, tz = P.z + Math.cos(P.face) * 3.5;
          const spot=G.COMP.followable(tx,tz) ? {x:tx,z:tz} : G.COMP.safeFollowPoint(P,false);
          const f = G.spawnFoe(-1,[fk,spot.x,spot.z]);
          f.practice=true;
          if (fk === "puppet") { f.hp = f.mhp = 5000; }
          G.ui.toast("已召唤 · " + FOES[fk].n);
        }, "召唤");
      }
      addBtn("💥 一键秒杀周围全部敌人", "直接按正规击杀结算掉落与任务计数", () => {
        let n = 0; for (const f of [...G.foes]) if (!f.dead) { G.damageFoe(f, 999999, true, 0, 0, 5); n++; }
        G.ui.toast(`已秒杀 ${n} 名敌人`); G.ui._isDev = false; G.ui.closePanel();
      }, "清场");
    }

    if (tab === 4) {
      const snaps = loadSnaps();
      body += `<p><small>测试多分支剧情（如《暗账迷云》三选一、赵大川双路线）前先存个快照，1 秒回档反复测全部分支！</small></p>`;
      for (const slot of ["A", "B", "C"]) {
        const cur = snaps[slot];
        const info = cur ? `${REALMS[cur.realm]?.n || "凡人"} · ${MAPS[cur.map]?.name || "青云镇"} · 灵石${cur.coin}` : "空槽位";
        addBtn(`📌 保存当前进度到【快照 ${slot}】`, `当前记录：${info}`, () => {
          G.save(); snaps[slot] = JSON.parse(JSON.stringify(G.S)); saveSnaps(snaps);
          G.ui.toast(`已存入调试快照 ${slot}`); openDev(4);
        }, "存入");
        if (cur) {
          addBtn(`⏪ 读取【快照 ${slot}】`, `回档至：${info}`, async () => {
            G.ui._isDev = false; G.ui.closePanel();
            await G.begin(JSON.parse(JSON.stringify(cur)));
            G.ui.toast(`已恢复快照 ${slot}`);
          }, "回档", true);
        }
      }
      addBtn("📋 复制当前存档 JSON 到剪贴板", "可跨电脑/手机粘贴同步进度，或发给 AI 复现特定 Bug 现场", async () => {
        G.save(); const txt = JSON.stringify(G.S);
        try { await navigator.clipboard.writeText(txt); G.ui.toast("存档码已复制到剪贴板！"); }
        catch (_) { window.prompt("请复制以下存档 JSON：", txt); }
      }, "导出");
      addBtn("📥 粘贴导入存档 JSON", "粘贴存档码立即跳转至对应现场", async () => {
        const txt = window.prompt("请粘贴存档 JSON：");
        if (!txt) return;
        try {
          const obj = JSON.parse(txt);
          if (!obj || typeof obj !== "object") throw new Error("格式无效");
          G.ui._isDev = false; G.ui.closePanel();
          await G.begin(Object.assign(G.newSave(), obj));
          G.ui.toast("存档导入成功！");
        } catch (e) { G.ui.toast("导入失败：JSON 格式有误"); }
      }, "导入");
      const hidden = localStorage.getItem(HIDE_BTN_KEY) === "1";
      addBtn(hidden ? "👁️ 显示右上角「调试」悬浮按钮" : "🙈 隐藏右上角「调试」按钮（截图/沉浸试玩用）", "隐藏后仍可按键盘 ~ / F2 或连点左上角角色头像 3 次重新呼出", () => {
        if (hidden) localStorage.removeItem(HIDE_BTN_KEY); else localStorage.setItem(HIDE_BTN_KEY, "1");
        syncBtnVis(); openDev(4);
      }, hidden ? "显示" : "隐藏");
    }

    const dismiss = () => { G.ui._isDev = false; G.ui.closePanel(); };
    G.ui.openPanel("🛠️ 天道调试台（~ / F2 快捷键）", body, [["返回游戏", dismiss]], tabs, acts, { dismiss });
    G.ui._isDev = true;
    const pane=G.ui.panel.querySelector(".body");
    pane.dataset.gm=String(tab);
    if(!refreshing) pane.scrollTop=0;
  }

  /** 每帧维持作弊增益（无敌 / 无限蓝零CD） */
  function update() {
    const P = G.P; if (!P || P.dead) return;
    if (dev.god) { P.hp = P.maxHp; }
    if (dev.infMp) { P.mp = P.maxMp; P.cd1 = 0; P.cd2 = 0; P.cd3 = 0; G.MA.refill(); P.potCd = 0; }
  }

  return { dev, ...growth, get freeUpgrade(){return growth.isFree();},
    set freeUpgrade(on){if(G.S) growth.setFree(on);}, applyPreset, catalog:()=>({
    skills:Object.keys(GONGFA), moves:Object.keys(MOVE_ARTS), items:Object.keys(ITEMS).filter(k=>ITEMS[k].cat!=="b"),
    weapons:Object.values(SPECIAL_WEAPONS).map(w=>w.id)
  }), buildPreset(id) {
    try { return buildPreset(G,id); } finally { if (G.S) ensureEquip(G.S); }
  }, openDev, openTitlePresets, update, isGod: () => dev.god, speedMul: () => (dev.fast ? 2.4 : 1) };
}
