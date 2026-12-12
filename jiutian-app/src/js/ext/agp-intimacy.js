/* ==== AGP 扩展包 v1：女性 NPC 亲密三级 + 胁迫分支（批次 2 / 批次 3）====
 * 挂载方式：包装 NPC[id].op()，在原选项之后追加，不新建系统、不改战斗/掉落/价格。
 * 依赖：ns / fv / nd / af / RT / L / G / pick —— 均在主脚本顶层，本块可直接引用。
 * 回滚：删掉本 <script> 块即可，游戏立刻恢复原状。
 * 文本占位：全部为虚构成年角色剧情。
 */
(function () {
  "use strict";
  if (typeof NPC !== "object" || typeof nd !== "function" || typeof ns !== "function") return;

  var FEM = ["lsn", "ay", "ycs", "lyx", "slx", "ym"];

  /* ---------- 三级亲密文本：l2 试探 / l3 私会 / l4 同房（分两段） ---------- */
  var ERO = {
    lsn: {
      l2: ["你把灵石压在柜台上，指尖顺着她的手腕滑下去。柳三娘没抽手，算盘珠子却停了一停：“……账还没算完呢。”声音低了半度，另一只手替你把袖口理平，掌心烫得不像话。",
           "她假装去够高处的酒坛，胸口几乎擦过你的脸，末了还斜你一眼：“看什么看，没见过算账的？”"],
      l3: ["账房门一掩，她反手落了栓，转身时腰已经贴上来。红烛只剩半寸，她仰头让你看清眼角那道疤，自己踮脚把唇送上来。吻又急又重，手指抓皱你的衣襟，喘着骂：“冤家……轻点，隔壁还有伙计。”",
           "她把你按坐在账房的圈椅上，自己跨坐着低头看你，衣带在一寸寸松。“说好了，”她声音发颤却还端着架子，“只这一回。”"],
      l4: ["长案上的账簿被推到一边。她整个人软在案面上，一只手还死死抓着算盘，另一只手胡乱攀着你的肩。烛火晃得厉害，她咬着唇不肯出声，直到那声呜咽终于漏出来，才狠狠在你肩上留下一个牙印：“……你倒是轻些。”",
           "灯灭之后她反倒不端着了，揽着你的脖子凑到耳边，声音哑得厉害，一句一句骂你，骂到最后自己先笑起来，把脸埋进你颈窝不肯抬。"]
    },
    ay: {
      l2: ["收摊时她把签筒塞进你怀里，指尖在你掌心多留了一瞬。阿萤低头理卦签，耳尖红透：“今日的卦象……我不收钱。你、你别看我。”",
           "她踮脚替你拂去肩上落灰，手停在半空没收回，眼睛亮得过分：“我算出你今日会来，就是没算出你会站这么近。”"],
      l3: ["卦摊后的旧屋只有一盏灯。阿萤把红绳系在两人腕上，绳子一动，她的呼吸就乱一分。“这是同心的结，”她小声说，“解不开的。”话没说完就被你抵在门板上，她仰着脸闭上眼，睫毛一直在抖。",
           "她整个人陷在被褥里，还攥着那半截卦签，声音软得几乎听不清：“我算过……我算过的，都是你。”"],
      l4: ["她怕疼又偏要逞强，抓着你后背的力道却越来越重，眼泪顺着鬓角流进枕头。红绳缠在两人手腕上，随着动作一下下收紧，她终于哭出声来喊你的名字，喊得又哑又急。",
           "事后她瘫在那里连手指都不想动，却还记得伸手替你把汗擦掉，红着眼笑：“这卦……我要记一辈子。”"]
    },
    ycs: {
      l2: ["海风里她替你系好剑穗，指尖在你腕上停了一停。云裳别开脸看着远海，声音很轻：“守着岛三百年，倒头一次觉得夜太长。”",
           "她默许你替她拂去鬓边碎发，睫毛垂下去，呼吸比平时乱。"],
      l3: ["静室里只点了一盏灯。她解下白玉簪放到你掌心，动作慢得像在交什么东西。“拿了就不许还。”她说完自己先靠过来，吻得很克制，手指却扣住你不放。",
           "清冷的人一旦破了防反而更缠人，她把脸贴在你胸口，闷声说：“别走。今夜别走。”"],
      l4: ["她连喘息都要端着，可越是忍着，身子越是诚实。指尖在你背上抓出几道红痕，最后终于放弃那点清冷，仰起脖颈，声音碎在潮声里。",
           "天快亮时她裹着外袍坐在窗边，回头看你，眼里是三百年来第一次的软：“明日之后，我还守我的岛。你……要记得回来。”"]
    },
    lyx: {
      l2: ["她把百花露递到你手里，你顺势握住她的手腕。林婉儿垂眸笑了下，没抽开，只把声音压低：“谷中人多眼杂……你别在人前这样。”",
           "转身时她故意慢了一步，肩头擦过你的手臂。"],
      l3: ["花径深处的暖阁门窗都关着，她背抵着门板，抬手勾住你的脖颈，凑近时才低声说：“他名义上是我道侣。可我从没让他碰过。”说完自己先吻上来，吻里全是豁出去的狠。",
           "她表面还在推你，手却是往你衣襟上抓的，最后轻轻哼了一声：“……就这一次，别让我后悔。”"],
      l4: ["百花香气被压得四散。她起初还端着仙子的样子，到后来什么体面都不剩，指甲抠进你肩背，哭着求你别停又骂你太过。",
           "事毕她伏在你怀里半天不作声，末了抬手在你胸口画了个圈：“今日之后，我算是背叛了药王谷。你得记着这笔账。”"]
    },
    slx: {
      l2: ["一曲终了，她独独留下你，指尖在琴案上勾住你的手。苏灵犀凑近，声音婉转：“侯爷今夜不在府里。这话，我只对你一人说。”",
           "她替你斟茶，袖口滑下去露出半截手臂，眼睛一直在看你。"],
      l3: ["红纱帐里她卸了珠翠，动作从容得像早算好这一刻。“别问，别想他，”她按住你要开口的唇，“今夜当我只是我。”说完自己先倾身过来，吻得又软又慢。",
           "琴弦被撞得响了一声，她笑出声，把脸埋进你颈侧：“……反正外头听不见。”"],
      l4: ["她到底是花魁，知道怎么把人的火一点点勾起来，也知道怎么在最后关头把腰塌下去。红纱被扯落的时候她仰着头，一声声唤得又黏又软，半点遮掩都没有。",
           "她靠在枕上抽着气笑：“侯爷养我三年，没一次像今夜。”随即又敛了神色，指尖点了点你的胸口：“这话出了这道门，就当没说过。”"]
    },
    ym: {
      l2: ["夜魅挑着你的下巴打量你，笑得放肆：“想跟我做交易？幽冥殿的价码，可不收灵石。”她说着，指尖已经顺着你的喉咙滑下去。",
           "魔火映在她眼里，她把身子靠过来，声音贴在耳侧：“……想好了再应。”"],
      l3: ["幽冥殿深处没有旁人。她把外袍随手一抛，赤足踩在玉阶上回头看你：“过来。我从不装模作样。”魔元缠上来时她并不闭眼，一直看着你，像在称量你敢不敢。",
           "她把你推在阶上，居高临下地笑：“我说过，这是交易。你出了几分力，我便还你几分。”"],
      l4: ["她一贯的从容在最后全散了，指尖掐进你的手臂，声音又狠又乱，连殿里的魔火都跟着一节节窜高。",
           "事后她撑着台阶喘气，半晌才嗤一声：“……三百年了，头一回有人让我忘了数清时辰。”说完丢给你一枚黑玉，转身就走。"]
    }
  };

  /* ---------- 胁迫分支（批次 3）：威逼 → 反抗 → 屈服 / 反杀 / 结仇 ---------- */
  var FORCE = {
    lsn: { w: "你把门闩上，威压压过去，柳三娘的算盘脱了手。她退到柜台边，脊背撞在木沿上，声音发抖却还硬着：“……你要做什么？韩山就在后院。”",
           r: "她突然抓起柜上的铜镇纸往你头上砸，另一只手去够门闩。",
           y: "她到底没撑住，手一点点松了。镇纸落在脚边，她闭着眼，脸偏到一边，指甲抠进柜台里，一声不吭地受着。事后她只冷冷丢下一句：“滚。”",
           k: "你刚压下她的手腕，后院忽然传来铁剑出鞘的龙吟。她笑容冷得发亮：“我说过，他在。”",
           h: "你终究松了手。她整了整衣襟，把散落的算盘珠一颗颗拈回去，没再看你：“从今日起，醉仙楼不做你的生意。”" },
    ay: { w: "你把她堵在卦摊后的小巷里。阿萤背抵着墙，签筒抱在怀里，声音发抖：“我、我算过今日……不是这样的。”",
           r: "她忽然把整筒卦签砸在你脸上，趁乱往巷口跑，被拽回来时哭得几乎说不出话。",
           y: "她哭到没了力气，最后只是低声哀求：“别在这里……别让人看见。”那夜的卦签散了一地，她始终没有睁眼。",
           k: "巷口忽然亮起天机城的巡灯。她抓住机会尖声呼救，你只能没入阴影。次日她的卦摊再没支起来。",
           h: "你收回手，她抱着签筒蹲下去，肩膀一抽一抽。此后见了你，她只低头绕着走。" },
    ycs: { w: "你把云裳抵在静室门边，剑气在你颈侧绷成一线。她脸色发白：“你压不过我，就别做这种事。”",
           r: "她剑锋一转直刺你的咽喉，逼得你后退半步，两人在狭室里过了三招。",
           y: "剑最终垂下去。她闭了闭眼，像是认了什么，只留下一句：“我会记着今夜。”此后她的眼神再没清亮过。",
           k: "她剑意暴涨，把你逼至门边，冷冷道：“滚出蓬莱。”",
           h: "你退了。她收剑入鞘，转身望海，一整夜没再回头。" },
    lyx: { w: "暖阁的窗被你扣死。林婉儿退到花架后面，指尖摸到了袖中毒针：“你想清楚，这里是药王谷。”",
           r: "毒针破空而来，擦着你的脸颊钉进梁柱，她趁势去推窗。",
           y: "毒针落了地。她软下去，手指抓着花架，最后连声音都没了，只剩急促的呼吸。事后她一言不发地整理衣襟，眼神空得可怕。",
           k: "窗外忽然响起大长老的气息。她笑了一下，把你推开：“他来了。”",
           h: "你松了手。她扶正花枝，声音很轻：“从今往后，谷中不欢迎你。”" },
    slx: { w: "你把门反锁。苏灵犀退到琴边，仍撑着笑意：“侯爷的人就在府外。你确定？”",
           r: "她抄起琴就砸，趁你避让时去扯门上的铜环。",
           y: "她被按在琴案上，红纱散了一地。全程她一声没出，只在你松手后低声说：“你会死在侯爷手里。”",
           k: "门外传来甲叶摩擦声。她扬声要喊，被你掩住嘴，两人僵持到脚步声远去。",
           h: "你退开，她理了理鬓发，笑得很淡：“今夜的事，我记下了。”" },
    ym: { w: "你把魔火压灭。夜魅却半点不怕，反倒笑着靠过来：“想用强？三百年没人敢。”",
           r: "她抬手就是一道魔焰，把你逼退三步，殿内的黑玉阶裂出细纹。",
           y: "她终究没再动手，只是冷冷看着你，像看一件货物：“随你。反正你我之间，本就是买卖。”",
           k: "魔焰反噬，你被震得气血翻涌。她收回手，嗤笑：“下次带够本钱再来。”",
           h: "你收了威压。她挑眉，转身坐回阶上：“识相。走吧。”" }
  };

  /* 按顺序读取两段式剧情，杜绝随机抽取导致事后描写先出或两段重复 */
  function seg(v, idx) {
    if (Array.isArray(v)) return String(v[Math.min(idx || 0, v.length - 1)] || "");
    return String(v || "");
  }

  /* 结合亡夫状态动态读取胁迫文本，避免韩山/侯爷已故后仍出现违和台词 */
  function forceLine(id, key, s) {
    var FO = FORCE[id] || {};
    if (s && s.husbDead) {
      if (id === "lsn" && key === "w") return "你把门闩上，威压压过去，柳三娘的算盘脱了手。她退到柜台边，脊背撞在木沿上，声音发抖却还硬着：“……韩山不在了，你就敢欺上门来？”";
      if (id === "lsn" && key === "k") return "你刚压下她的手腕，楼下忽然涌来几名醉仙楼的护院与巡城修士，拍门声震得木闩直响。她冷笑一声：“真当老娘守寡就孤立无援了？”";
      if (id === "slx" && key === "w") return "你把门反锁。苏灵犀退到琴边，仍撑着笑意：“侯爷虽已故去，可这府中旧部还在外头。你确定？”";
      if (id === "slx" && key === "y") return "她被按在琴案上，红纱散了一地。全程她一声没出，只在你松手后低声说：“这笔账，我会用余生慢慢跟你算。”";
    }
    return seg(FO[key], 0);
  }

  FEM.forEach(function (id) {
    var N = NPC[id];
    if (!N || typeof N.op !== "function") return;
    var origOp = N.op, origHi = N.hi;

    /* 结仇 / 屈服之后，招呼语要能看出态度变化 */
    if (typeof origHi === "function") {
      N.hi = function () {
        try {
          var s = ns(id);
          if (s.hate === 2) return "（她看见你，眼神像在看一条蛇，声音压得极冷）有事说事，说完就走。";
          if (s.hate === 1) return "（她把脸别到一边，只当没看见你。）";
        } catch (e) {}
        return origHi.apply(this, arguments);
      };
    }

    N.op = function () {
      var out = [];
      try { out = origOp.apply(this, arguments) || []; } catch (e) { out = []; }
      if (!Array.isArray(out)) out = [];
      var s = null, v = 0, nm = N.n;
      try { s = ns(id); v = s.f || 0; } catch (e) { return out; }
      var E = ERO[id] || {}, FO = FORCE[id] || {};
      var canIntimate = s.hate !== 2;

      /* ---- L2：好感 ≥30 的近身试探（两段顺序推进，首次加满好感，重温按月计好感） ---- */
      if (canIntimate && v >= 30 && E.l2 && (!s.i30 || v < 60)) {
        out.push([s.i30 ? "\u3010\u8fd1\u8eab\u3011\u518d\u5bfb\u7531\u5934\u8f7b\u89e6\u5979\u7684\u6307\u5c16" : "\u3010\u8fd1\u8eab\u3011\u501f\u7740\u9012\u4e1c\u897f\u78b0\u5979\u7684\u624b", function () {
          var first = !s.i30;
          s.i30 = Math.max(s.i30 || 0, 1);
          var tip = "";
          try {
            if (first) tip = af(id, 5);
            else if (typeof mOnce === "function" && mOnce(s, "agpEro")) tip = af(id, 3);
          } catch (e) {}
          L("【亲密】你与" + nm + "的距离近了一寸。", "g");
          return nd(seg(E.l2, 0) + (tip ? "<br><small class=\"g\">" + tip + "</small>" : ""), id, [
            ["顺势把她揽近", function () {
              var tip2 = "";
              try { if (first || s.i30 < 2) tip2 = af(id, 4); } catch (e) {}
              s.i30 = 2;
              return nd(seg(E.l2, 1) + (tip2 ? "<br><small class=\"g\">" + tip2 + "</small>" : ""), id, [
                [fv(id) >= 60 ? "（已可邀约夜间私会）" : "（好感 ≥60 可续私会）", function () { return nd("她按住你的手腕摇头，眼尾却是红的。", id); }]
              ]);
            }],
            ["见好就收", function () { return nd("她别过脸去，耳根还红着。", id); }]
          ]);
        }]);
      }

      /* ---- L3：好感 ≥60 的私会（两段顺序推进，首次载入传记） ---- */
      if (canIntimate && v >= 60 && E.l3 && (!s.i60 || v < 90)) {
        out.push([s.i60 ? "\u3010\u79c1\u4f1a\u3011\u591c\u6df1\u518d\u8d74\u50fb\u9759\u5e7d\u4f1a" : "\u3010\u79c1\u4f1a\u3011\u7ea6\u5979\u591c\u91cc\u5230\u50fb\u9759\u5904", function () {
          var first = !s.i60;
          s.i60 = Math.max(s.i60 || 0, 1);
          var tip = "";
          try {
            if (first) {
              tip = af(id, 8);
              if (typeof addBio === "function") addBio("夜深幽会", "与" + nm + "月下私会，情意暗通。");
            } else if (typeof mOnce === "function" && mOnce(s, "agpEro")) {
              tip = af(id, 3);
            }
          } catch (e) {}
          L("【私会】你与" + nm + "独处了一夜。", "g");
          return nd(seg(E.l3, 0) + (tip ? "<br><small class=\"g\">" + tip + "</small>" : ""), id, [
            ["把她抱进怀里", function () {
              var tip2 = "";
              try { if (first || s.i60 < 2) tip2 = af(id, 6); } catch (e) {}
              s.i60 = 2;
              return nd(seg(E.l3, 1) + (tip2 ? "<br><small class=\"g\">" + tip2 + "</small>" : ""), id, [
                ["天快亮了，替她理好衣襟", function () { return nd("她低声说了句什么，你没听清，只看见她笑了。", id); }]
              ]);
            }],
            ["到此为止", function () { return nd("她理了理鬓发，转身时脚步比来时慢。", id); }]
          ]);
        }]);
      }

      /* ---- L4：好感 ≥90 的同房（两段顺序推进，可重温，首次载入传记） ---- */
      if (canIntimate && v >= 90 && E.l4) {
        out.push([s.i90 ? "\u3010\u540c\u623f\u3011\u4eca\u591c\u7559\u5979\u518d\u5171\u826f\u5bb5" : "\u3010\u540c\u623f\u3011\u8981\u5979\u4eca\u591c\u7559\u4e0b", function () {
          var first = !s.i90;
          s.i90 = Math.max(s.i90 || 0, 1);
          var tip = "";
          try {
            if (first) {
              tip = af(id, 10);
              if (typeof addBio === "function") addBio("红烛同宿", "与" + nm + "彻夜相守，互许身心。");
            } else if (typeof mOnce === "function" && mOnce(s, "agpEro")) {
              tip = af(id, 4);
            }
          } catch (e) {}
          L("【同房】" + nm + "今夜没有走。", "g");
          return nd(seg(E.l4, 0) + (tip ? "<br><small class=\"g\">" + tip + "</small>" : ""), id, [
            ["抱紧她，再要一次", function () {
              return nd(seg(E.l4, 1), id, [
                ["拥着她睡到天亮", function () {
                  var tip2 = "";
                  try { if (first || s.i90 < 2) tip2 = af(id, 8); } catch (e) {}
                  s.i90 = 2;
                  return nd("天光透进来时，她还睡着，手一直没松开。" + (tip2 ? "<br><small class=\"g\">" + tip2 + "</small>" : ""), id);
                }]
              ]);
            }],
            ["替她盖好被子", function () { return nd("她睁眼看了看你，什么也没说，往你这边靠了靠。", id); }]
          ]);
        }]);
      }

      /* ---- 胁迫分支：须真实修为不弱于对方且 ≥筑基，避免金丹胁迫元婴 ---- */
      var myRealm = (typeof G === "object" && G) ? (G.lv >> 2) : 0;
      var sim = (typeof G === "object" && G && G.npcSim) ? G.npcSim[id] : null;
      var npcRealm = sim ? (sim.lv >> 2) : (N.lv != null ? (N.lv >> 2) : 1);
      if (FO.w && !s.fo && myRealm >= 1 && myRealm >= npcRealm && s.hate !== 2) {
        out.push(["\u3010\u80c1\u8feb\u3011\u4ee5\u4fee\u4e3a\u76f8\u903c", function () {
          s.fo = 1;
          L("【胁迫】你以修为威压逼向" + nm + "。", "r");
          return nd(forceLine(id, "w", s), id, [
            ["由她反抗，再压下去", function () {
              return nd(forceLine(id, "r", s), id, [
                ["继续按住她（屈服）", function () {
                  var preF = typeof fv === "function" ? fv(id) : (s.f || 0);
                  /* 按角色性格区分屈服结算：慕强/嗜刺激/古灵精怪反差型可正向加好感，高傲刚烈低好感型结死仇 */
                  var reactMap = {
                    ym:  { always: 1, posDelta: 10, posEmo: "慕强臣服", posNote: "她被你彻底压服后非但未恼，眼底反倒亮起妖冶兴味：“好霸道……三百年里，你算头一个压得住我的。”", posLeave: "她慢条斯理理好衣襟，冲你抛了个挑衅的笑：“下回别让我等太久。”" },
                    lsn: { minFav: 25, posDelta: 8, posEmo: "禁忌沉沦", posNote: "泼辣掌柜嘴上还在低声骂你，指尖却在松开时反钩住你袖口，眼尾潮红——越是禁忌失控，她反而越放不下。", posLeave: "她别过脸哼了一声，却把柜台下的好酒推过来一壶。", negDelta: -12, negHate: 1, negEnemy: 0, negEmo: "冷淡戒备" },
                    ay:  { minFav: 30, posDelta: 8, posEmo: "娇怯依恋", posNote: "古灵精怪的小卜者原本就悄悄把红绳系在你身上，此刻被你强势压住反倒心跳失控，哭得软绵绵却越发黏人。", posLeave: "她红着眼眶扯了扯你衣角，小声嘟囔：“霸道鬼……不许骗我。”", negDelta: -15, negHate: 1, negEnemy: 0, negEmo: "受惊疏远" },
                    slx: { minFav: 30, posDelta: 6, posEmo: "欲拒还迎", posNote: "惯戴体面面具的名乐师被你撕开克制，竟生出一股隐秘悸动，眼波流转间多了几分真切依赖。", posLeave: "她拢起红纱轻笑一声，眼神却始终黏在你背影上。", negDelta: -14, negHate: 2, negEnemy: 1, negEmo: "畏恨交织" },
                    lyx: { minFav: 50, posDelta: 5, posEmo: "羞愤沉沦", posNote: "向来顾忌谷中体面的她，反倒借着你的强势卸下了心头枷锁，既羞且软，再难对你真正设防。", posLeave: "她低头理着微乱的衣襟，耳根红透，没有赶你走。", negDelta: -16, negHate: 2, negEnemy: 1, negEmo: "畏恨交织" },
                    ycs: { minFav: 60, posDelta: -4, posHate: 1, posEmo: "爱恨纠缠", posNote: "清冷剑修终究难忘旧情，眼底虽含薄怒，却未彻底与你决裂。", posLeave: "她默默收起佩剑背身望海，没有再提赶你出岛。", negDelta: -20, negHate: 2, negEnemy: 1, negEmo: "畏恨交织" }
                  };
                  var cfg = reactMap[id] || { minFav: 999, negDelta: -18, negHate: 2, negEnemy: 1, negEmo: "畏恨交织" };
                  var hitPos = !!(cfg.always || preF >= (cfg.minFav != null ? cfg.minFav : 999));
                  var delta = hitPos ? cfg.posDelta : (cfg.negDelta != null ? cfg.negDelta : -18);
                  var hateLv = hitPos ? (cfg.posHate || 0) : (cfg.negHate != null ? cfg.negHate : 2);
                  var makeEnemy = !hitPos && !!cfg.negEnemy;
                  s.hate = hateLv;
                  s.forced = 1;
                  if (s.forcedAtFav == null) s.forcedAtFav = preF;
                  s.forcedCount = (s.forcedCount || 0) + 1;
                  s.complexEmotion = hitPos ? cfg.posEmo : (cfg.negEmo || "畏恨交织");
                  try { af(id, delta); } catch (e) { s.f = (s.f || 0) + delta; }
                  if (G && G.rp && typeof G.rp.魔道 === "number") G.rp.魔道 += 4;
                  if (makeEnemy) {
                    if (typeof setPlayerRel === "function") setPlayerRel(id, "死敌");
                    if (typeof COUPLES !== "undefined" && COUPLES[id] && !s.husbDead) {
                      var cp = COUPLES[id];
                      s.husbAnger = 100;
                      G.husbandNemesis = G.husbandNemesis || [];
                      if (!G.husbandNemesis.some(function (x) { return x.wifeId === id; })) {
                        G.husbandNemesis.push({ wifeId: id, wifeName: nm, hName: cp.husband, lv: cp.hLv, hTrait: cp.hTrait || "刚烈", atM: G.m });
                      }
                    }
                  }
                  var deltaStr = (delta >= 0 ? "+" : "") + delta;
                  if (hitPos && delta > 0) {
                    L("【压服·" + s.complexEmotion + "】" + nm + "被你的强势彻底折服，反生隐秘悸动（好感" + deltaStr + "，魔道+4）。", "g");
                    return nd(forceLine(id, "y", s) + "<br><br>" + cfg.posNote + "<br><small class=\"g\">性格触发【" + s.complexEmotion + "】· 好感 " + deltaStr + " · 魔道声望+4</small>", id, [["离开", function () { return nd(cfg.posLeave || "她没有送你，眼神却一直落在你身上。", id); }]]);
                  }
                  L("【胁迫】" + nm + "被迫屈从，心底埋下" + (makeEnemy ? "深仇" : "心结") + "（好感" + deltaStr + "，魔道+4）。", "r");
                  return nd(forceLine(id, "y", s) + (hitPos && cfg.posNote ? "<br><br>" + cfg.posNote : "") + "<br><small class=\"r\">好感 " + deltaStr + " · 魔道声望+4" + (makeEnemy ? " · 关系转为死敌" : " · 态度转冷") + "</small>", id, [["离开", function () { return nd((hitPos && cfg.posLeave) || "她没有送你，也没有抬头。", id); }]]);
                }],
                ["任她反击（反杀）", function () {
                  s.hate = 1;
                  try { af(id, -15); } catch (e) { s.f = Math.max(-30, (s.f || 0) - 15); }
                  if (G && typeof G.hp === "number") G.hp = Math.max(1, Math.floor(G.hp * 0.85));
                  L("【反杀】" + nm + "拼死反抗，你得手未成，反受了轻伤（好感-15）。", "r");
                  return nd(forceLine(id, "k", s) + "<br><small class=\"r\">气血受损 · 好感 -15</small>", id, [["退走", function () { return nd("她站在原地喘气，眼睛始终盯着你。", id); }]]);
                }]
              ]);
            }],
            ["终究松手（结怨）", function () {
              s.hate = 1;
              try { af(id, -10); } catch (e) { s.f = Math.max(-30, (s.f || 0) - 10); }
              L("【结怨】你收手放过了" + nm + "，但她已对你心生戒备（好感-10）。", "r");
              return nd(forceLine(id, "h", s) + "<br><small class=\"r\">好感 -10</small>", id, [["离开", function () { return nd("从此她再没给过你好脸色。", id); }]]);
            }]
          ]);
        }]);
      }

      return out;
    };
  });
})();
