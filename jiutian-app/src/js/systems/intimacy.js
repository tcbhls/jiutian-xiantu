/* ==== js/systems/intimacy.js ==== */
/* 《九天仙途》红袖同心系统：约会、洞府日常、合卺、信物、情笺与双人神通。 */
(function (W) {
  "use strict";
  const IDS = () => (W.INTIMACY_DATA ? INTIMACY_DATA.ORDER : []);
  const data = id => W.INTIMACY_DATA && INTIMACY_DATA.H[id];
  const name = id => (data(id) || {}).n || (NPC[id] && NPC[id].n) || id;
  const month = () => G.m || 0;
  function S() {
    if (!G) return null;
    let s = G.intimacy = G.intimacy || {};
    s.dates = s.dates || {}; s.tokens = s.tokens || {}; s.letters = s.letters || {};
    s.homes = Array.isArray(s.homes) ? s.homes : []; s.daily = s.daily || {};
    s.combos = s.combos || {}; s.reads = s.reads || {}; s.marriage = s.marriage || null;
    return s;
  }
  function rc(id) { return G.rs && G.rs.c && G.rs.c[id]; }
  function met(id) { let c = rc(id); return (c && c.met > 0) || fv(id) > 0 || !!(G.f && G.f["dao_" + id]); }
  function partner(id) { let c = rc(id); return c ? c.st >= 4 : !!(G.f && G.f["dao_" + id]); }
  function pledged(id) { let c = rc(id); return c ? c.st >= 3 : fv(id) >= 130 || partner(id); }
  function stageLabel(id) {
    if (!met(id)) return "未结识";
    let c = rc(id);
    if (c && typeof RSTG !== "undefined" && RSTG[c.st]) return RSTG[c.st];
    let v = fv(id);
    return partner(id) ? "道侣" : pledged(id) ? "定情" : v >= 90 ? "倾心" : v >= 50 ? "知己" : "相识";
  }
  function cold(id) { let c = rc(id); return !!(c && c.cold > month()); }
  function available(id) {
    if (!met(id) || NDEAD(id) || fv(id) < 0 || Math.floor(18 + G.m / 12) < 18) return false;
    if (W.RomanceModule && RomanceModule._debug && rc(id) && !RomanceModule._debug.isAdult(id)) return false;
    return true;
  }
  function gain(id, n) { return af(id, n); }
  function msg(title, text, id, rewards, kind) {
    if (rewards) notifyResult(title, text, kind || "good", rewards);
    return nd(`<b>${title}</b><br>${text}${rewards ? `<br><small class="g">${rewards.join(" · ")}</small>` : ""}`, NPC[id] ? id : null);
  }
  function eligibleCombo(id) { return available(id) && partner(id) && S().tokens[id] && fv(id) >= 200; }
  function unlockCombos(quiet) {
    let s = S(); if (!s) return;
    IDS().forEach(id => {
      if (eligibleCombo(id) && !s.combos[id]) {
        s.combos[id] = 1;
        let co = data(id).combo;
        if (fTech(co)) L(`【同心秘术】你与${name(id)}情意圆满，领悟双人合击《${co.n}》！设为随行道侣后可在战斗中使用。`, "g");
        if (!quiet) addBio("同心秘术", `与${name(id)}领悟双人合击《${co.n}》。`);
      }
    });
  }
  function fTech(co) {
    if (!T[co.n]) T[co.n] = { m: co.m, c: co.c, r: co.r, cat: "合击", elem: "无", cd: 4, d: co.d };
  }
  const SCENES = {
    boat: { n: "画舫夜游", min: 50, txt: id => `灯影沿水纹一盏盏散开，画舫穿过桥洞，喧声便远了。${name(id)}坐在船头，衣袖被晚风轻轻送到你手边。你替她拢住散发，她没有躲，只将一杯温酒推来。船行到江心，你们十指相扣，听橹声摇碎满河月色。` },
    spring: { n: "灵泉共浴", min: 110, txt: id => `竹帘隔住外间灯火，灵泉雾气在石灯旁缓缓浮动。你与${name(id)}各自解下外袍，先入水的人回身伸手，另一人顺势握住。温泉漫过肩头，她替你将湿发拢到耳后，额头相抵，呼吸近在咫尺。后来只剩水声与低低的笑语；披衣上岸时，她仍牵着你的袖口不肯松。` },
    wine: { n: "月下对酌", min: 70, txt: id => `檐角挂着一轮清月，${name(id)}斟酒时总先替你试温。三巡后她眼角染上薄红，话比平日多了些，说起旧年独自走过的长路。你把外袍披到她肩上，她便就势靠过来。杯盏碰了一声轻响，余下的醉意都化在相视一笑里。` },
    whisper: { n: "耳畔私语", min: 90, txt: id => `更漏声缓，${name(id)}倚在廊柱旁等你走近。你在她耳边唤了一声只有彼此知晓的称呼，她指尖骤然收紧，抬眼时眸光盈盈。那些不便在人前说的话，便混着兰香一句句落在耳际。她听完后轻轻吻过你的唇角，笑得像藏起了一轮月亮。` },
    hands: { n: "十指相扣", min: 50, txt: id => `长街游人如织，你与${name(id)}并肩走过石桥。她先碰了碰你的手背，又故作不经意地移开。你追上去扣住她的五指，她安静片刻，随后一根根收拢手指，掌心温热。余下那段路，谁也没有提何时该松开。` },
    sword: { n: "揽腰御剑", min: 90, txt: id => `云海在脚下翻涌，你扶${name(id)}踏上飞剑，一手稳稳揽住她的腰。剑光拔起时她低呼一声，转身抱住你，衣袂与发丝一同掠过面颊。越过群峰后她已不再紧张，却仍旧靠在你怀里，指着远方霞色要你慢些飞。` }
  };
  function date(id, kind) {
    let s = S(), sc = SCENES[kind];
    if (!available(id) || cold(id) || !sc || fv(id) < sc.min) return;
    let key = id + ":" + kind;
    if (s.dates[key] === month()) return msg("佳期刚叙", `${name(id)}笑道：“今日已游过一回，余下的话留着慢慢说。”`, id);
    s.dates[key] = month();
    let favor = gain(id, kind === "spring" ? 9 : 7);
    let exp = Math.floor(NEED() * 0.035);
    gx(exp);
    if (G.companion && G.companion !== id && fv(G.companion) >= 90) triggerJealous(G.companion, id, `你与${name(id)}共赴「${sc.n}」`);
    let dTxt = sc.txt(id);
    if (W.JT_FEM_MIND && W.JT_FEM_MIND.adaptIntimacyText) dTxt = W.JT_FEM_MIND.adaptIntimacyText(id, kind, dTxt);
    return msg(sc.n + " · " + name(id), dTxt, id, ["好感 " + favor, "修为 +" + fm(exp)]);
  }
  function token(id) {
    let s = S(), d = data(id);
    if (!available(id) || !pledged(id) || !d) return;
    if (s.tokens[id]) return msg("定情信物", `<b>${d.token.n}</b><br>${d.token.d}<br><small>${d.trait}</small>`, id);
    s.tokens[id] = 1;
    let favor = gain(id, 8);
    addBio("交换信物", `与${name(id)}交换定情信物「${d.token.n}」。`);
    return msg("定情信物 · " + d.token.n, `${d.token.d}<br><br>${name(id)}亲手将信物系在你随身之处：“见它，便如见我。”此后每月可收到她的千里情笺；正式结为道侣后，可邀她入驻洞府。`, id, ["获得 " + d.token.n, "好感 " + favor]);
  }
  function letter(id) {
    let s = S(), d = data(id); if (!s.tokens[id]) return;
    let idx = s.letters[id] || 0, text = d.letters[idx % d.letters.length];
    s.letters[id] = idx + 1; s.reads[id] = month();
    return msg("千里传音 · 第" + (idx + 1) + "笺", `<span class="letter-text">${text}</span><br><br>纸背另有一行小字：${d.soothe}`, id);
  }
  function home(id) {
    let s = S();
    if (!available(id) || !s.tokens[id] || !partner(id)) return;
    if (!G.df) return msg("尚无洞府", "可先在非宗门之地开辟洞府，再邀她长住。", id);
    if (!s.homes.includes(id)) {
      s.homes.push(id);
      L(`【红袖入驻】${name(id)}携信物与行囊入住你的洞府静室。`, "g");
      s.homes.forEach(other => { if (other !== id && !cold(other)) triggerJealous(other, id, `${name(id)}也入住了你的洞府`); });
    }
    G.loc = G.df.loc;
    return msg("红袖静室 · " + name(id), `${name(id)}将静室收拾妥当，窗下新供了一枝花。她已经入驻洞府，可在此体验晨起绾发、侍茶、抚琴助修。`, id);
  }
  function daily(id, kind) {
    let s = S(), key = id + ":" + kind;
    if (!s.homes.includes(id) || !G.df || G.df.loc !== G.loc || cold(id)) return;
    if (s.daily[key] === month()) return msg("红袖日常", "这项互动本月已经完成，下月再来。", id);
    s.daily[key] = month();
    let favor = gain(id, 3), text, reward;
    if (kind === "hair") {
      text = `晨光落在妆台前，${name(id)}让你坐好，桃木梳缓缓穿过发间。她俯身替你束发，呼吸偶尔拂过耳侧，镜中两人的目光碰在一处。最后她没有立刻退开，只将下巴轻轻搁在你肩上。`;
      reward = "道心 +1"; G.s.道心++;
    } else if (kind === "tea") {
      text = `${name(id)}将灵茶先斟半盏，试过温度才递给你。你握住她尚未收回的手，她便顺势坐在身旁。茶烟袅袅，你们分食一碟点心，说着无须急着说完的家常话。`;
      reward = "气血与灵力恢复"; G.hp = HP(); G.mp = MP();
    } else {
      text = `琴案前，${name(id)}抬手试了一个音，随后抬眸看你。琴声起初清浅，渐渐与你的吐纳相合，灵力沿周天安稳流转。曲终时她掌心覆上你的手背，屋内仍有余音。`;
      reward = "修为 +" + fm(Math.floor(NEED() * 0.06)); gx(NEED() * 0.06);
    }
    if (W.JT_FEM_MIND && W.JT_FEM_MIND.adaptIntimacyText) text = W.JT_FEM_MIND.adaptIntimacyText(id, kind, text);
    return msg(INTIMACY_DATA.DAI[kind].n + " · " + name(id), text, id, [reward, "好感 " + favor]);
  }
  function marry(id) {
    let s = S();
    if (!available(id) || !s.tokens[id] || !G.df || G.df.loc !== G.loc || fv(id) < 140) return;
    if (!partner(id)) {
      if (rc(id) && W.RomanceModule) RomanceModule._debug.doDao(id);
      else {
        G.f["dao_" + id] = 1; G.f.dao = name(id);
        if (!G.rs.dao.includes(id)) G.rs.dao.push(id);
        if (typeof setPlayerRel === "function") setPlayerRel(id, "道侣");
      }
    }
    let cost = 520;
    if (s.marriage && s.marriage.id === id) return msg("结发合卺", `你与${name(id)}已经行过合卺大礼，婚书就收在静室木匣中。`, id);
    if (G.g < cost) return msg("合卺大典", `筹备仙门典礼需灵石 ${cost}，当前灵石不足。`, id);
    G.g -= cost; recordEcon("out", "合卺大典", cost);
    s.marriage = { id, m: month() }; G.f.dao = name(id);
    if (!s.homes.includes(id)) {
      s.homes.push(id);
      s.homes.forEach(other => { if (other !== id && !cold(other)) triggerJealous(other, id, `你与${name(id)}举行了合卺大典`); });
    }
    G.companion = id;
    let favor = gain(id, 10);
    addBio("结发合卺", `于${G.df.loc}洞府与${name(id)}举办仙门合卺大典。`);
    let night = null;
    try { night = W.ERO_SCENES && ERO_SCENES.get(id, "bed"); } catch (e) { night = null; }
    if (!night) night = `夜深人静，红烛照着案上的婚书与${data(id).token.n}。你们相拥坐在榻边，将白日未说完的话慢慢叙到天明。`;
    return msg("仙门结发合卺大典", `山门悬起红绸，云海边钟鸣九响。故交与宗门弟子循灯而来，见证你与${name(id)}共立长生誓约。<br><br>礼官呈上玉卺，你们各执一半，饮尽合卺酒。她替你抚平礼服上的折痕，你为她绾好被风吹乱的发。宾客喝彩声里，她与你十指相扣，低声道：“今日之后，洞府灯火便是我俩共同的家。”<br><br>${night}`, id, ["结为道侣并入驻洞府", "设为随行道侣", "灵石 -" + cost, "好感 " + favor]);
  }
  function triggerJealous(other, withId, why) {
    if (!available(other) || cold(other)) return;
    let stance = (data(other) || {}).arch;
    if (stance === "wn" && Math.random() < 0.55) return;
    let c = rc(other); if (c) c.cold = month() + 2;
    G.jealousNote = { id: other, withId, why, m: month() };
    L(`【红颜吃味】${name(other)}得知${why}，近日有些冷淡。前往情缘详情可赠礼或耐心哄慰。`, "mu");
  }
  function soothe(id) {
    let s = S(), c = rc(id), d = data(id);
    if (!c && !G.jealousNote) return;
    if (c) c.cold = -1;
    if (G.jealousNote && G.jealousNote.id === id) G.jealousNote = null;
    let favor = gain(id, 5);
    let txt = `${d.soothe}<br><br>${name(id)}沉默片刻，终于重新握住你的手：“下回，别让我从别人那里听说。”她将额头靠过来，语气已软了下来。`;
    if (W.JT_FEM_MIND && W.JT_FEM_MIND.adaptIntimacyText) txt = W.JT_FEM_MIND.adaptIntimacyText(id, "whisper", txt);
    return msg("冰释前嫌 · " + name(id), txt, id, ["冷战解除", "好感 " + favor]);
  }
  function giftSoothe(id) {
    let keys = Object.keys(G.inv).filter(k => /^[hocd]:/.test(k)).sort((a, b) => tk(b) - tk(a));
    if (!keys.length) return msg("赠礼哄人", "背包中没有可赠之物，先备一份心意再来。", id);
    let k = keys[0]; dec(k);
    let c = rc(id); if (c) c.cold = -1;
    if (G.jealousNote && G.jealousNote.id === id) G.jealousNote = null;
    let favor = gain(id, 6);
    let txt = (W.JT_FEM_MIND && W.JT_FEM_MIND.reactGift)
      ? W.JT_FEM_MIND.reactGift(id, nm(k), true, false, "")
      : `你将${nm(k)}递过去，${name(id)}嘴上说着“以为一件东西便能揭过么”，却还是双手接住。`;
    return msg("以礼寄情 · " + name(id), txt, id, ["赠出 " + nm(k), "冷战解除", "好感 " + favor]);
  }
  function actions(id) {
    if (!available(id)) return [];
    let s = S(), out = [["❤ 红袖同心 · 约会/信物/日常", () => { G.intimacySel = id; dg = null; tab = 18; return "KEEP"; }]];
    if (cold(id) || (G.jealousNote && G.jealousNote.id === id)) out.push(["哄她解开心结", () => soothe(id)], ["赠礼哄人", () => giftSoothe(id)]);
    if (eligibleCombo(id)) out.push(["设为随行道侣 · 解锁合击", () => { G.companion = id; L(`【同行】${name(id)}已随你同行，可在战斗中施展《${data(id).combo.n}》。`, "g"); return nd(`${name(id)}与你并肩而立：“下一剑，一起出。”`, NPC[id] ? id : null); }]);
    return out;
  }
  function panel() {
    unlockCombos(true);
    let allIds = IDS();
    let metIds = allIds.filter(met);
    let id = allIds.includes(G.intimacySel) ? G.intimacySel : (metIds[0] || allIds[0]);
    G.intimacySel = id;
    let s = S(), d = data(id), a = [], lockedMilestones = [];
    /* 顶部仅展示已结识红颜切换胶囊（若当前选中未结识也保留），方便手机单手快速切换且不刷屏 */
    let switchIds = metIds.includes(id) ? metIds : [id].concat(metIds);
    let tabs = switchIds.length > 1
      ? `<div class="seg">${switchIds.map(x => `<span class="${x === id ? "on" : ""}" data-i="${act(() => { G.intimacySel = x; ui(); })}">${name(x)}${fv(x) > 0 ? " " + fv(x) : ""}</span>`).join("")}</div>`
      : "";
    let favNow = fv(id), pct = Math.min(100, Math.max(0, Math.floor(Math.max(0, favNow) / 200 * 100)));
    let stgTxt = stageLabel(id);
    let p = tabs + `<div class="cd intimacy-hero"><div class="rh"><b>红袖同心 · ${name(id)}</b><span class="tg">${stgTxt}</span>${s.homes.includes(id) ? `<span class="fl g">已入驻</span>` : ""}${cold(id) ? `<span class="fl r">冷战中</span>` : ""}<i>好感 ${favNow}/200</i></div>${bar(Math.max(0, favNow), 200, "#c0607a")}<small style="display:block;margin-top:4px">${d ? d.trait : ""}</small></div>`;
    p += `<div class="cd"><b>定情与传音</b><br>${s.tokens[id] ? `<b class="ac">${d.token.n}</b><br><small>${d.token.d}<br>已收到并展读 ${s.letters[id] || 0} 封情笺。</small>` : `<small>定情后可交换专属信物。信物是邀请入驻、举行合卺和参悟同心秘术的共同凭证。</small>`}</div>`;
    if (!met(id)) p += `<div class="cd"><small>尚未结识。可先在红颜情缘页查看她的所在与相遇方式。</small></div>`;
    if (s.tokens[id]) a.push(["展读千里情笺", () => { dg = letter(id); ui(); }]);
    if (pledged(id) && !s.tokens[id]) a.push(["交换专属定情信物", () => { dg = token(id); ui(); }]);
    /* 仅把当前已解锁可执行的互动放入底部操作区；未达好感门槛的互动收拢为清晰里程碑列表 */
    Object.keys(SCENES).forEach(k => {
      let sc = SCENES[k];
      if (!available(id) || favNow < sc.min) {
        lockedMilestones.push(`${sc.n}（好感${sc.min}）`);
      } else {
        let doneM = s.dates[id + ":" + k] === month();
        a.push([sc.n + (doneM ? "（本月已叙）" : ""), () => { dg = date(id, k); ui(); }, cold(id) || doneM]);
      }
    });
    let canHome = available(id) && s.tokens[id] && partner(id) && G.df;
    if (!s.homes.includes(id)) {
      if (canHome) a.push(["邀她入驻洞府静室", () => { dg = home(id); ui(); }]);
      else lockedMilestones.push(`邀入洞府（需信物+道侣+开辟洞府）`);
    } else {
      ["hair", "tea", "qin"].forEach(k => a.push([INTIMACY_DATA.DAI[k].n + (s.daily[id + ":" + k] === month() ? "（本月已做）" : ""), () => { dg = daily(id, k); ui(); }, !G.df || G.df.loc !== G.loc || cold(id) || s.daily[id + ":" + k] === month()]));
    }
    let canMarry = available(id) && s.tokens[id] && G.df && G.df.loc === G.loc && favNow >= 140 && !(s.marriage && s.marriage.id === id);
    if (canMarry) {
      a.push(["举行合卺大典（520灵石）", () => { dg = marry(id); ui(); }]);
    } else if (!(s.marriage && s.marriage.id === id)) {
      lockedMilestones.push(`合卺大典（需信物+洞府+好感140）`);
    }
    if (cold(id) || (G.jealousNote && G.jealousNote.id === id)) a.push(["耐心哄她解开心结", () => { dg = soothe(id); ui(); }], ["赠礼哄人", () => { dg = giftSoothe(id); ui(); }, !Object.keys(G.inv).some(k => /^[hocd]:/.test(k))]);
    if (partner(id)) a.push([G.companion === id ? "正在随行道侣" : "邀她随行道侣", () => { G.companion = id; L(`【同行】${name(id)}已随你同行。`, "g"); ui(); }, G.companion === id]);
    if (lockedMilestones.length) {
      p += `<div class="cd"><b>待解锁亲密里程碑（${lockedMilestones.length}项）</b><br><small class="mu">${lockedMilestones.join(" · ")}</small></div>`;
    }
    p += `<div class="cd"><b>洞府红袖日常</b><br><small>${G.df ? (G.df.loc === G.loc ? "当前位于洞府，可举行合卺、安排入驻与日常互动。" : `洞府在${G.df.loc}，前往后可安排静室日常。`) : "尚未开辟洞府。"}${s.homes.length ? `<br>已入驻：${s.homes.map(name).join("、")}` : ""}</small></div>`;
    let co = d.combo;
    p += `<div class="cd"><b>道侣同心秘术 · ${co.n}</b><br><small>${co.d}<br>条件：专属信物＋正式道侣＋好感200（当前${favNow}）。${s.combos[id] ? `<b class="g">已领悟；她随行时，战斗技能栏可直接施放。</b>` : ""}</small></div>`;
    a.push(["返回红颜情缘", () => { tab = 13; ui(); }]);
    return [p, a];
  }
  function combatButtons(a, e) {
    if (!G || !e) return;
    unlockCombos(true);
    let id = G.companion;
    if (!eligibleCombo(id)) return;
    let co = data(id).combo; fTech(co);
    let cd = e.cds && e.cds[co.n] || 0;
    a.push([`❤ ${co.n} · ${co.c}灵${cd ? `[CD:${cd}]` : ""}`, () => {
      if (G.mp < co.c || cd) return;
      G.mp -= co.c; e.cds[co.n] = 5;
      let damage = Math.max(1, Math.floor(AT() * co.m * (0.9 + Math.random() * 0.2) - e.df * 0.35));
      e.hp -= damage;
      let heal = Math.floor(HP() * 0.15);
      G.hp = Math.min(HP(), G.hp + heal);
      e.eFx.break = { t: 2, v: 0.35 };
      L(`【${co.n}】你与${name(id)}心意相通，联手造成 ${fm(damage)} 点伤害，回复 ${fm(heal)} 气血，并施加两回合破甲！`, "g");
      if (e.hp <= 0) return win();
      ePhase(e); if (G.hp <= 0) return lose(); ui();
    }, G.mp < co.c || cd > 0]);
  }
  W.intimacyUI = panel;
  W.IntimacyModule = { actions, combatButtons, unlockCombos, triggerJealous, state: S, eligibleCombo, SCENES };
})(window);
