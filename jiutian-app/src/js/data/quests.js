/* ==== data/quests.js ==== */
/* 《九天仙途》任务模块 quests_module.js
 * 接口：/workspace/jiutian/QUEST_API.md（window.QuestModule.init(api) + 可选钩子）
 * 内容：11 条 NPC 长线任务 + 5 条奇遇事件链。全部为原创文本。
 * 存档：全部状态存放于 api.qs()（即 G.qs）下：{v, q:{任务id:{st,s,b,y,k,end}}, fl:{跨任务标记}, dead:{npcId:1}, ry:{}}
 *   旧存档没有这些字段时自动补默认值。
 * 设计要点（参考 team/detective/research.md 第9、10条）：
 *   - NPC 会老去、突破、死亡；死后留下遗物；好感为负会嘲讽（扣道心）乃至雇人围杀，好感高会年年送礼。
 *   - 限时剧情前一至两年在日志中放出【传闻】预告；错过不直接断线，改为代价更高、奖励略低的补救版。
 *   - 多处剧情必须/可以用阵法（困龙阵擒敌、聚灵阵救人、四象护身阵守城、九宫渡劫阵护法、迷踪阵脱身、庚金杀阵淬锋/断阵眼）。
 * 依赖的 API：qs npc favor lv realm realmName year loc sect stat rep hasItem knowsFormation formations
 *   log addGold addExp addStat addRep addContrib addLife hurt heal addItem takeItem itemName addGear
 *   defArtifact giveArtifact defTech learnTech knowsTech learnFormation fight dialog say npcOptions addEvent
 *   addEncounter npcs chance rand pick；钩子 onMonth onArrive onKill onFight list。
 * 对缺失 API 一律做了特性检测（缺失则跳过该效果，不报错）。
 */
(function(){
"use strict";
var A=null,DEF={},ORDER=[],NPCQ={};
var FQ={jl:[4,0,"聚灵阵"],sx:[4,1,"四象护身阵"],mz:[3,0,"迷踪阵"],kl:[4,2,"困龙阵"],gj:[5,2,"庚金杀阵"],jg:[9,4,"九宫渡劫阵"]};
var RN=["炼气","筑基","金丹","元婴","化神","炼虚","合体","渡劫","大乘"];
/* ---------- 基础工具 ---------- */
function f(name){return A&&typeof A[name]=="function"?A[name]:null}
function call(name){var fn=f(name);if(!fn)return undefined;return fn.apply(A,[].slice.call(arguments,1))}
function S(){var s=A.qs();if(!s.q)s.q={};if(!s.fl)s.fl={};if(!s.dead)s.dead={};if(!s.ry)s.ry={};s.v=1;return s}
function Q(id){var s=S();var q=s.q[id];if(!q)q=s.q[id]={st:0,b:{},y:-1,k:0};if(!q.b)q.b={};return q}
function R(){return call("realm")||0}
function YR(){return call("year")||0}
function LV(){return call("lv")||0}
function T(){return Math.min(8,R())}
function GR(m){return Math.floor(m*60*Math.pow(1.95,R()))}           /* 灵石奖励随大境界缩放 */
function SBv(m){return Math.max(1,Math.floor(4*Math.pow(1.6,R())*m))}  /* 宗门贡献，同宗门公式 */
function EL(base){return Math.max(base,LV())}                         /* 敌人等级不低于玩家 */
function has(k){return call("hasItem",k)||0}
function take(k,n){return call("takeItem",k,n||1)!==false}
function anyT(prefix,minT,n){n=n||1;for(var t=minT||0;t<9;t++)if(has(prefix+t)>=n)return prefix+t;return null}
function log(t,c){call("log",t,c||"")}
function fav(id){var n=call("npc",id);return n?n.f||0:0}
function addFav(id,n){return call("favor",id,n)||""}
function NN(id){var l=call("npcs")||{};return l[id]?l[id].n:id}
function yrs(q,n){return YR()-q.y>=n}
function dead(id){return !!S().dead[id]}
function kill(id,why){if(dead(id))return;S().dead[id]=1;log("【噩耗】"+NN(id)+why,"r")}
function stat(k){return call("stat",k)||0}
function art(o){var fn=f("giveArtifact");if(!fn)return o.n;fn.call(A,o.n);return o.n}
function tech(n){if(f("learnTech"))A.learnTech(n);return n}
function gear(t,q){return call("addGear",Math.min(8,t),q)||"法器"}
/* 阵法：阵旗档位同主游戏规则（不低于“当前大境界-1”阶，且不低于阵法本身阶数） */
function zInfo(id){var x=FQ[id],o=call("formations");if(o&&o[id]){var g=o[id];return[g.q||x[0],g.t!=null?g.t:x[1],g.n||x[2]]}return x}
function zTier(id){var z=zInfo(id);return Math.min(8,Math.max(z[1],R()-1))}
function zHave(id){if(!call("knowsFormation",id))return -1;var z=zInfo(id);for(var t=zTier(id);t<9;t++)if(has("q:"+t)>=z[0])return t;return -1}
function zUse(id){var t=zHave(id);if(t<0)return false;take("q:"+t,zInfo(id)[0]);call("addFormationExp",id,4);log("你布下"+zInfo(id)[2]+"，阵旗×"+zInfo(id)[0]+"化作灵光。","g");return true}
/* 阵法选项：未习得/阵旗不足时禁用并说明原因 */
function zOpt(id,label,fn){var z=zInfo(id),known=call("knowsFormation",id),ok=zHave(id)>=0;
 return[label+"（"+z[2]+"·"+["一","二","三","四","五","六","七","八","九"][zTier(id)]+"阶以上阵旗×"+z[0]+(known?(ok?"":"，阵旗不足"):"，未习得")+"）",function(){if(!zUse(id))return say("阵旗不足，阵势未成。");return fn()},!ok]}
function say(t,c,title){return{title:title||"",t:t,c:c||[["继续",function(){}]]}}
function rumor(id,text){var s=S();if(s.ry[id])return;s.ry[id]=YR()+1;log("【传闻】"+text,"mu")}
/* ---------- 任务定义 DSL ---------- */
/* stage: {at:npcId|"@地点"|"@*"|fn(q), d:进度说明, h:下一步提示, req:fn(q)->""|缺失条件, go:fn(q)->node,
 *         dl:年限, miss:fn(q) 超时补救, rumor:[提前年数,文本]} */
function D(o){DEF[o.id]=o;ORDER.push(o.id)}
function cur(id){var q=Q(id),d=DEF[id];return d.stages[q.st]}
function atOf(st,q){return typeof st.at=="function"?st.at(q):st.at}
function reqOf(st,q){return st.req?st.req(q)||"":""}
function txt(v,q){return typeof v=="function"?v(q):v}
function start(id){var q=Q(id);q.s="active";q.st=1;q.y=YR();log("【新任务】"+DEF[id].title+"——"+txt(DEF[id].stages[1].d,q),"g")}
function next(id,n){var q=Q(id);q.st=n==null?q.st+1:n;q.y=YR();var st=DEF[id].stages[q.st];if(st)log("【"+DEF[id].title+"】"+txt(st.d,q),"mu")}
function done(id,end){var q=Q(id);q.s="done";q.end=end||"";log("【任务完成】"+DEF[id].title+(end?"——"+end:""),"g")}
function fail(id,end){var q=Q(id);q.s="failed";q.end=end||"";log("【任务失败】"+DEF[id].title+(end?"——"+end:""),"r")}
function active(id){var q=Q(id);return q.s=="active"}
function fight(id,tag,o){o.key="qm|"+id+"|"+tag;if(o.l==null)o.l=LV();A.fight(o)}
/* 地点型阶段：到达或在当地历练时触发 */
function locReady(loc,any){var hit=[];ORDER.forEach(function(id){var q=Q(id),d=DEF[id];if(q.s!="active")return;var st=d.stages[q.st];if(!st)return;var at=atOf(st,q);if(!at||at[0]!="@")return;
 if(any?at=="@*":at=="@"+loc){if(!reqOf(st,q))hit.push(id)}});return hit}
function openStage(id){var q=Q(id),st=cur(id),node=st.go(q);if(!node)return false;node.title=node.title||DEF[id].title;A.dialog(node);return true}
/* ====================================================================== */
/*                               NPC 长线                                  */
/* ====================================================================== */
var ARTS=[
 {n:"柳氏阵盘",s:"b",t:4,tr:{def:.08,cult:.08},d:"柳衡毕生心血所炼的阵盘，盘面焦痕犹在，阵纹却完好。"},
 {n:"守门铁枪",s:"w",t:3,tr:{def:.05,hpx:.08,crit:.04},d:"一杆擦得锃亮的凡铁长枪，枪杆上刻着十八道守夜的划痕。"},
 {n:"执法玄令",s:"b",t:3,tr:{crit:.05,def:.05,dmg:.05},d:"青云宗执法堂玄铁令，持令者可先斩后奏。"},
 {n:"周天星图",s:"b",t:6,tr:{cult:.12,crit:.05,dmg:.06},d:"沈砚秋推演百年而成的星斗阵图，展开时满室星辉。"},
 {n:"砚秋青旗",s:"b",t:5,tr:{def:.1,dodge:.05},d:"沈砚秋随身的青色小阵旗，旗面上的阵纹会自己流动。"},
 {n:"萤火灯",s:"b",t:4,tr:{crit:.06,dodge:.06,cult:.06},d:"阿萤以自身因果线编成的灯芯，照见之处杀机无所遁形。"},
 {n:"破军",s:"w",t:6,tr:{dmg:.2,crit:.07},d:"石小锤以地火与庚金剑气淬锋九次的仙兵胚，剑鸣如军阵冲锋。"},
 {n:"小锤剑",s:"w",t:5,tr:{dmg:.14,crit:.04},d:"石小锤出师之作，剑脊上歪歪扭扭刻着“小锤”二字。"},
 {n:"赤铜拐",s:"b",t:4,tr:{frg:.12,hpx:.1},d:"炉婆婆拄了三百年的赤铜拐杖，地火也烧不坏它。"},
 {n:"禁军虎符",s:"b",t:5,tr:{dmg:.08,def:.08,hpx:.06},d:"可调天都禁军一营的虎符，秦统领亲手相赠。"},
 {n:"观星盘",s:"b",t:6,tr:{cult:.1,crit:.05,dodge:.05},d:"钦天监镇监之宝，盘上七星会随天劫方位转动。"},
 {n:"图腾骨弓",s:"w",t:5,tr:{crit:.08,dmg:.1},d:"巨猿王脊骨所制的长弓，弓背画着岩朵亲手描的赤色图腾。"},
 {n:"赤图腾",s:"b",t:5,tr:{ls:.06,dmg:.08},d:"岩朵死后额上褪下的赤色图腾，犹带蛊血的余温。"},
 {n:"碧海潮生剑",s:"w",t:6,tr:{dmg:.16,dodge:.06},d:"云裳的佩剑，出鞘时能听见潮声。"},
 {n:"过客斗笠",s:"a",t:6,tr:{dodge:.1,hpx:.08},d:"一顶旧斗笠，戴上后连天劫都要多看一眼才找得到你。"},
 {n:"玄牝珠",s:"b",t:5,tr:{cult:.12,hpx:.08},d:"玄牝秘境的灵核，握在掌心能听见天地呼吸。"},
 {n:"青云护山印",s:"b",t:6,tr:{def:.12,hpx:.1,cult:.05},d:"青云宗护山大阵的副印，只授予守住山门的人。"},
 {n:"无涯剑匣",s:"b",t:4,tr:{dmg:.1,crit:.04},d:"季无涯的剑匣，匣中三十六道剑痕各是一场生死。"}];
var TECHS=[["截阵指",{m:3.6,c:45,r:3}],["破阵枪",{m:3.2,c:35,r:2}],["萤火流光",{m:3.8,c:50,r:3}],["暗影杀",{m:5.2,c:65,r:3}],
 ["星陨",{m:6,c:90,r:4}],["潮生剑诀",{m:7,c:110,r:4}],["无涯剑诀",{m:4.4,c:60,r:2}],["玄胤魂刃",{m:5.5,c:80,r:3}]];

/* ---- 1 柳三娘：阵堂遗恨 ---- */
D({id:"lsn",title:"阵堂遗恨",npc:"lsn",who:"柳三娘@青云镇",stages:[
 {at:"lsn",req:function(){var n=call("npc","lsn")||{};return R()>=2&&((n.q||0)>=3||fav("lsn")>=40)?"":"x"},
  go:function(){return say("三娘把一块焦黑的阵盘碎片放在柜上：“我爹柳衡的阵堂在血煞魔渊边上，被一个叫厉沧的魔将一把火烧了。三十年了，我连他的骨头都没收回来。你若去魔渊……替我找找阵堂旧址。”",[["“我替你去。”",function(){start("lsn");return say("她别过脸去，算盘珠子拨得噼啪响：“活着回来，酒钱全免。”")}],["“魔渊凶险，容我再想想。”",function(){}]])}},
 {at:"@血煞魔渊",d:"前往血煞魔渊，寻找柳氏阵堂旧址。",h:"去西域血煞魔渊（到达或历练时触发）。",
  go:function(q){return say("血雾里，你找到一片被烧成琉璃的焦土。残阵的阵纹仍在微微发亮，阵眼处一具骸骨抱着阵盘，至死未松手。远处，两名血煞巡卫正朝这里走来。",[
   zOpt("jl","以聚灵阵唤醒残阵留影",function(){q.b.vision=1;call("addExp",.2);next("lsn");return say("残阵吸饱灵气，浮出一段留影：火光里，一个披血色鳞甲的男人踩碎了阵眼——厉沧。留影最后，柳衡把阵盘塞进怀里，朝着青云镇的方向望了一眼。你收殓骸骨，趁巡卫未至悄然离开。修为小进。")}),
   ["收殓骸骨，与巡卫一战",function(){fight("lsn","guard",{n:"血煞巡卫",l:EL(10),elite:true})}],
   ["暂且退走",function(){}]])}},
 {at:"lsn",d:function(q){return"将柳衡遗骨"+(q.b.vision?"与留影":"")+"带回青云镇交给柳三娘。"},h:"回青云镇找柳三娘。",
  go:function(q){return say("三娘接过骸骨，手抖得拿不住酒壶。良久她才开口："+(q.b.vision?"“厉沧……我认得这张脸。”":"“是他，阵盘上有我爹的记号。”")+"“听说厉沧如今已是元婴魔将。我不求你冒险，只是……这口气我咽了三十年。”",[
   ["“这笔债，我替你讨。”",function(){next("lsn");return say("她把一坛封了三十年的灵酒塞给你：“等你回来再开。”"+addFav("lsn",10))}],
   ["“人死不能复生，放下吧。”",function(){call("addStat","道心",2);call("addGold",GR(2));done("lsn","你劝三娘放下。她把阵堂旧事封进酒坛，从此醉仙楼多了一味“故人酒”。道心+2。");return say("“……也好。”她笑了笑，眼角那道疤却红了。")}]])}},
 {at:"@血煞魔渊",d:"在血煞魔渊找到屠阵魔将厉沧，为柳家讨债。",h:"元婴期后前往血煞魔渊。困龙阵可将其生擒。",req:function(){return R()>=3?"":"需元婴期"},
  rumor:[0,"西域商旅说，血煞魔渊有个披血鳞甲的魔将近来常在旧阵堂废墟出没，像在找什么东西。"],
  go:function(q){return say("旧阵堂废墟上，厉沧踩着焦土冷笑：“柳家还有人？那阵盘本座找了三十年。”",[
   zOpt("kl","布困龙阵，生擒厉沧",function(){q.b.cap=1;fight("lsn","boss",{n:"屠阵魔将·厉沧（被困）",l:EL(15),m:.85,boss:true})}),
   ["拔剑，斩杀厉沧",function(){q.b.cap=0;fight("lsn","boss",{n:"屠阵魔将·厉沧",l:EL(15),m:1.1,boss:true})}],
   ["时机未到，退走",function(){}]])}},
 {at:"lsn",d:function(q){return q.b.cap?"厉沧已被你以困龙阵生擒，押回青云镇听凭三娘处置。":"厉沧已伏诛，回青云镇告诉柳三娘。"},h:"回青云镇找柳三娘。",
  go:function(q){
   if(!q.b.cap)return say("你把厉沧的血鳞甲放在柜上。三娘看了很久，取出那坛三十年的酒，倒了两碗，一碗洒在地上。“爹，有人替你讨回来了。”她把一只布包推给你：“他最后炼成的阵盘，该给用得上的人。”",[["收下",function(){art(ARTS[0]);call("addRep","正道",8);done("lsn","厉沧伏诛，得【柳氏阵盘】。");}]]);
   return say("被困龙锁链捆着的厉沧跪在醉仙楼后院。三娘握着菜刀，指节发白。",[
    ["“交给你，亲手了断。”",function(){art(ARTS[0]);tech("截阵指");call("addStat","道心",-1);q.b.end="hand";done("lsn","三娘手刃仇人，传你柳家秘传《截阵指》与【柳氏阵盘】。道心-1。");return say("刀落之后，三娘在后院坐了一夜。天亮时她把柳家秘传的《截阵指》抄给你：“我这辈子用不上了。”")}],
    ["“押去青云宗执法堂，昭告天下。”",function(){art(ARTS[0]);call("addRep","正道",15);call("addContrib",SBv(15));q.b.trib=1;q.b.end="law";done("lsn","厉沧当众伏法，柳家冤情昭雪。三娘重开柳氏阵堂，此后每年送你阵旗。得【柳氏阵盘】，正道+15，宗门贡献增加。");return say("执法堂当众宣读厉沧罪状，柳衡之名重新刻上青云镇的功德碑。三娘关了酒楼三天，第四天门口挂起一块新匾：柳氏阵堂。")}]])}}],
 fights:{guard:function(q,w){if(w){next("lsn");log("你斩退巡卫，收殓了柳衡的遗骨。","g")}},
  boss:function(q,w){if(w){next("lsn");log("厉沧"+(q.b.cap?"被困龙阵锁住，束手就擒。":"伏诛。"),"g")}else log("厉沧狞笑着退入血雾。你仍可再战。","r")}},
 trib:function(q){var t=T();call("addItem","q:"+t,2);log("柳氏阵堂托人送来"+["一","二","三","四","五","六","七","八","九"][t]+"阶阵旗×2，附一张字条：“酒钱照旧免。”","g")}
});

/* ---- 2 赵大川：守门人 ---- */
D({id:"zdc",title:"守门人",npc:"zdc",who:"赵大川@青云镇",stages:[
 {at:"zdc",req:function(){var n=call("npc","zdc")||{};return R()>=1&&((n.q||0)>=2||fav("zdc")>=25)?"":"x"},
  go:function(){return say("赵大川摩挲着枪杆：“我四十有二了，再过几年气血一衰，这辈子就到头了。听说破境丹能撞开筑基的门……我想试一回，哪怕就一回。”",[["“我替你寻一枚破境丹。”",function(){start("zdc");return say("他咧嘴笑，眼眶却湿了：“我赵大川这辈子没求过人。”"+addFav("zdc",6))}],["“伪灵根筑基，九死一生。”",function(){}]])}},
 {at:"zdc",d:"为赵大川寻一枚破境丹（任意阶），助他冲击筑基。",h:"坊市或宗门宝库可得破境丹，带回青云镇。若会聚灵阵，可布阵为他护法。",dl:8,
  rumor:[6,"青云镇的老卫兵说，赵大川近来咳得厉害，守夜时常扶着城墙喘气。"],
  miss:function(q){q.b.late=1;log("【守门人】赵大川气血已衰。他仍想冲关，但如今除了破境丹，还需一株千年灵芝（四阶灵药）吊住气血。","r")},
  req:function(q){return anyT("d:破境:",0)?(q.b.late&&!has("h:3")?"另需千年灵芝×1":""):"需破境丹×1"},
  go:function(q){var pk=anyT("d:破境:",0);return say("赵大川盘坐在城楼上，手里攥着你给的丹药："+(q.b.late?"“晚了几年，骨头更脆了……管他的。”":"“来吧！”"),[
   zOpt("jl","布聚灵阵为他护法",function(){take(pk);if(q.b.late)take("h:3");q.b.zj=1;next("zdc");return say("聚灵阵中灵气如潮，赵大川浑身骨节爆响，一声长啸——筑基成了！他跪在城楼上，对着你重重磕了三个头。"+addFav("zdc",20))}),
   ["让他直接服丹冲关",function(){take(pk);if(q.b.late)take("h:3");q.b.zj=call("chance",q.b.late?.3:.45)?1:0;next("zdc");return say(q.b.zj?"他七窍渗血，硬生生撞开了那道门。筑基！"+addFav("zdc",15):"丹力冲断了他三条经脉。他吐出一口黑血，修为散尽，却笑了：“试过了，不亏。”"+addFav("zdc",8))}],
   ["再等等",function(){}]])}},
 {at:"zdc",d:function(q){return q.b.zj?"赵大川已筑基，数年后再去看他。":"赵大川冲关失败、修为尽废，仍守着城门。数年后再去看他。"},h:"三年后回青云镇看望赵大川。",req:function(q){return yrs(q,3)?"":"需再过"+(3-(YR()-q.y))+"年"},
  go:function(q){if(!q.b.zj)return say("赵大川两鬓已白，背也驼了，枪还擦得锃亮：“当年那一回，值。”他指着城外，“我教了几个娃娃站桩，不求仙缘，强身而已。”",[["陪他守一夜城门",function(){call("addStat","道心",1);next("zdc");return say("这一夜无事。天亮时他说：“城外的妖兽，近来不太对劲。”道心+1。")}]]);
   return say("赵大川换了青云宗的灰袍，修为已到筑基中期。他搓着手：“我……我想拜你为师。当年要不是你，我早老死在城门洞里了。”",[
    ["收他为徒",function(){q.b.tudi=1;call("setAssist","zdc",1);next("zdc");return say("他三跪九叩，敬了一杯粗茶。你多了个比你大二十多岁的徒弟。"+addFav("zdc",10))}],
    ["“你的路，自己走。”",function(){q.b.tudi=0;next("zdc");return say("他愣了愣，抱拳：“是，前辈说得对。”转身时腰杆挺得笔直。")}]])}},
 {at:"@青云镇",d:"兽潮将至青云镇。回青云镇守城（金丹以上）。",h:"金丹期后在青云镇历练或抵达时触发。四象护身阵可护住城门。",
  req:function(q){return R()>=2&&yrs(q,2)?"":(R()<2?"需金丹期":"兽潮尚未到来")},
  rumor:[1,"万妖山脉的猎户说，今年山里的妖兽成群往西迁，方向正是青云镇。"],
  go:function(q){return say("黄昏，妖兽潮漫过山脊，直扑青云镇。城门前，赵大川横枪而立"+(q.b.zj?"，灵光护体。":"，一身凡骨，寸步不退。"),[
   zOpt("sx","布四象护身阵护住城门",function(){q.b.shield=1;fight("zdc","tide",{n:"兽潮妖王",l:EL(10),boss:true,m:.95})}),
   ["冲出城门迎战妖王",function(){q.b.shield=0;fight("zdc","tide",{n:"兽潮妖王",l:EL(10),boss:true})}]])}},
 {at:function(q){return q.b.dead?"@青云镇":"zdc"},d:function(q){return q.b.dead?"赵大川死在了城门前。回青云镇料理他的后事。":"兽潮已退，去城门找赵大川。"},h:"回青云镇。",
  go:function(q){
   if(q.b.dead)return say("赵大川被葬在城门外的小坡上，坟头插着他那杆枪。守城卫们说，他最后一句话是：“城门……关好。”",[["拔起铁枪，替他守下去",function(){art(ARTS[1]);call("addStat","道心",3);done("zdc","赵大川战死城门。你继承【守门铁枪】，道心+3。")}]]);
   if(q.b.tudi)return say("徒弟赵大川浑身是血，却笑得像个孩子：“师父，城门守住了。”此后每年，他都会托人送来山里猎得的妖丹。",[["“好徒儿。”",function(){q.b.trib=1;call("addStat","道心",2);call("addStat","根骨",1);done("zdc","徒弟赵大川成了青云镇城卫统领，此后年年孝敬妖丹。道心+2，根骨+1。")}]]);
   return say("赵大川把一本卷了边的册子递给你：“我家祖传的枪谱，我这资质练不出名堂，你拿着。”",[["收下枪谱",function(){tech("破阵枪");call("addRep","正道",10);done("zdc","赵大川成了城卫统领。得赵家枪谱《破阵枪》，正道+10。")}]])}}],
 fights:{tide:function(q,w){if(w){if(!q.b.shield&&!q.b.zj){q.b.dead=1;kill("zdc","为护城门，战死于兽潮之中。")}next("zdc");log(q.b.dead?"妖王伏诛，城门却塌了一角。":"妖王伏诛，青云镇安然无恙。",q.b.dead?"r":"g")}
  else{q.b.dead=1;kill("zdc","为掩护你撤退，独自堵在城门洞里。");next("zdc")}}},
 trib:function(q){var t=T();call("addItem","c:"+t,1);log("徒弟赵大川托人送来"+call("itemName","c:"+t)+"一枚。","g")}
});

/* ---- 3 周执事：账册疑云 ---- */
D({id:"zzs",title:"账册疑云",npc:"zzs",who:"周执事@青云镇",stages:[
 {at:"zzs",req:function(){return call("sect")>=2&&R()>=2?"":"x"},
  go:function(){return say("周执事合上账册，压低声音：“三年来，阵堂报损的阵基灵石合计三万有余，可护山大阵一块阵基都没换过。这事我只敢跟你说。”",[["“我去查。”",function(){start("zzs");return say("“黄沙城黑市的独眼老七，什么赃都收。从他那里查起。”")}],["“宗门的浑水，我不蹚。”",function(){}]])}},
 {at:"dyq",d:"去黄沙城找独眼老七，查清是谁在黑市销赃青云宗的阵基灵石。",h:"黄沙城·独眼老七。",
  go:function(q){var c=GR(3);return say("老七独眼一转：“青云宗的货？有，有。买主是谁我可不能白说。”",[
   ["付"+c+"灵石买消息",function(){if((call("gold")||0)<c)return say("“没钱？那就请回。”");call("addGold",-c);q.b.info=1;next("zzs");return say("“卖货的是青云宗传功长老韩崇的人，买主……血煞渊。”他咧嘴一笑，“这消息值这个价。”"+addFav("dyq",5))}],
   ["拔剑逼问",function(){addFav("dyq",-15);fight("zzs","thug",{n:"老七的打手",l:EL(9),elite:true})}]])}},
 {at:"zzs",d:"查明主谋是传功长老韩崇，买主是血煞渊。回青云镇禀报周执事。",h:"青云镇·周执事。",
  go:function(q){return say("周执事听完，脸色煞白。这时一名小童送来一只锦盒——里面是一叠灵票，压着韩崇的手书：“同门一场，何必。”",[
   ["“同去青云宗，当众揭发韩崇。”",function(){next("zzs");return say("周执事把账册揣进怀里：“我这条命，今天交给你了。”"+addFav("zzs",10))}],
   ["收下封口灵石，此事作罢",function(){call("addGold",GR(8));call("addRep","魔道",10);call("addStat","道心",-2);S().fl.han=1;fail("zzs","你收了韩崇的灵石。三月后，周执事失踪，账册不翼而飞。韩崇仍在宗内。道心-2。");kill("zzs","失踪了，有人说在后山寒潭里见过他的灰袍。");return say("周执事看着你，什么也没说。")}]])}},
 {at:"@青云宗",d:"回青云宗，当众揭穿韩崇。",h:"前往青云宗（到达或历练时触发）。困龙阵可封住他的遁路。",
  go:function(q){return say("执事堂前，周执事高举账册。韩崇冷笑一声，周身腾起血色魔光：“既然藏不住，那就都留下吧！”",[
   zOpt("kl","布困龙阵封住他的遁路",function(){q.b.trap=1;fight("zzs","han",{n:"传功长老韩崇（被困）",l:EL(LV()),m:1,boss:true})}),
   ["当众拔剑",function(){fight("zzs","han",{n:"传功长老韩崇",l:EL(LV()+1),m:1.1,boss:true})}],
   ["容我准备",function(){}]])}},
 {at:"zzs",d:"韩崇伏诛。回青云镇见周执事。",h:"青云镇·周执事。",
  go:function(q){return say("周执事已升任执法堂执事，灰袍换成了玄袍，手里还捧着那本账册：“掌门亲口说，这一功记你头上。这块令牌，本该是我的，我想给你。”",[["收下执法玄令",function(){art(ARTS[2]);call("addContrib",SBv(20));call("addRep","正道",15);S().fl.hanDead=1;done("zzs","韩崇伏诛，内奸肃清。得【执法玄令】，正道+15，宗门贡献大增。")}]])}}],
 fights:{thug:function(q,w){if(w){q.b.info=1;next("zzs");log("打手倒地，老七赔笑说出实情：卖主是传功长老韩崇的人，买主是血煞渊。","g")}},
  han:function(q,w){if(w){next("zzs");log("韩崇伏诛，执事堂前一片死寂。","g")}else log("韩崇遁入后山。你仍可再找他。","r")}}
});

/* ---- 4 沈砚秋：阵道问心 ---- */
D({id:"syq",title:"阵道问心",npc:"syq",who:"沈砚秋@天机城",stages:[
 {at:"syq",req:function(){var k=0;for(var id in FQ)if(call("knowsFormation",id))k++;return R()>=1&&k>=1?"":"x"},
  go:function(){return say("沈砚秋用阵旗挡住你的去路：“会布阵？那答我一问：阵眼被敌人看穿，当如何？”",[
   ["加倍灌注灵石，硬撑",function(){return say("“蠢。”他转身走了。（可再来作答）"+addFav("syq",-2))}],
   ["以假眼掩真眼，虚实相生",function(){start("syq");return say("他第一次正眼看你：“有点意思。我手头缺个帮手。”"+addFav("syq",8))}],
   ["立刻撤阵",function(){return say("“逃得快倒是本事。”他冷笑。（可再来作答）")}]])}},
 {at:"syq",d:"沈砚秋需要寒冰铁×4修补天机城护城阵眼。",h:"北域极北冰原等地可采寒冰铁（四阶矿材 o:3），交给天机城沈砚秋。",req:function(){return R()>=2&&has("o:3")>=4?"":(R()<2?"需金丹期":"需寒冰铁×4")},
  go:function(){return say("沈砚秋接过寒冰铁，十指翻飞，护城阵眼重新亮起。",[["“小事。”",function(){take("o:3",4);if(!call("knowsFormation","sx"))call("learnFormation","sx");else call("addGold",GR(3));next("syq");return say("“我不欠人情。”他扔给你一卷阵图——"+(call("knowsFormation","sx")?"四象护身阵的精要。":"")+addFav("syq",10))}]])}},
 {at:"syq",d:"沈砚秋说有一件大事要与你商量。三年后去天机城。",h:"元婴期，且三年后回天机城。",req:function(q){return R()>=3&&yrs(q,3)?"":(R()<3?"需元婴期":"需再等些时日")},
  go:function(q){return say("沈砚秋展开一张铺满半间屋子的星图：“周天星斗阵，能护天机城千年。阵成只差一样——天工城的地火根脉。抽走它，天工城万炉俱熄，炉婆婆守火三百年……她会死。”他直视你，“你帮不帮？”",[
   ["“我帮你取地火。”",function(){q.b.side=1;next("syq");return say("“我就知道你分得清轻重。”"+addFav("syq",10))}],
   ["“用一个人的命换阵，不行。”",function(){q.b.side=0;next("syq");return say("他沉默良久，卷起星图：“那就别挡我的路。”"+addFav("syq",-25))}],
   ["以九宫渡劫阵代替地火（需九宫渡劫阵、道心≥18）",function(){q.b.side=2;next("syq");return say("他盯着你推演的阵图看了一夜，天亮时哑声道：“九宫代火……我怎么没想到。”"+addFav("syq",15))},!(call("knowsFormation","jg")&&stat("道心")>=18)]])}},
 {at:function(q){return q.b.side==1?"@天工城":q.b.side==0?"@天机城":"syq"},
  d:function(q){return q.b.side==1?"去天工城地火眼，抽取地火根脉。":q.b.side==0?"沈砚秋已动身强取地火。去天机城截住他。":"以九宫渡劫阵为周天星斗阵代替地火。"},
  h:function(q){return q.b.side==1?"前往天工城。":q.b.side==0?"前往天机城（迷踪阵可周旋，困龙阵可困住他）。":"带足阵旗回天机城找沈砚秋。"},
  go:function(q){
   if(q.b.side==1)return say("地火眼前，炉婆婆拄着赤铜拐挡在那里：“我就知道会有这一天。”",[
    ["对炉婆婆出手",function(){fight("syq","lpp",{n:"守火人·炉婆婆",l:EL(LV()),boss:true})}],
    ["收手，回去劝沈砚秋",function(){q.b.side=0;return say("你转身离开。身后炉婆婆叹了口气：“好孩子。”"+addFav("lpp",15))}]]);
   if(q.b.side==0)return say("天机城外，沈砚秋青衫染尘，身后阵旗如林：“你还是来了。”",[
    zOpt("kl","布困龙阵困住他",function(){q.b.trap=1;fight("syq","duel",{n:"阵师沈砚秋（被困）",l:EL(LV()+1),boss:true,m:.9})}),
    ["正面破阵",function(){fight("syq","duel",{n:"阵师沈砚秋",l:EL(LV()+1),boss:true,m:1.05})}]]);
   return say("九宫渡劫阵在星斗阵中心缓缓转动，替代了地火的位置。整座天机城的阵纹同时亮起。",[
    zOpt("jg","以九宫渡劫阵为阵心",function(){next("syq");return say("周天星斗阵成，无人伤亡。沈砚秋对你深深一揖。")}),["阵旗还不够，下次再来",function(){}]])}},
 {at:"syq",d:function(q){return q.b.side==0?"沈砚秋败于你手。决定他的结局。":"周天星斗阵已成。去见沈砚秋。"},h:"天机城·沈砚秋。",
  go:function(q){
   if(q.b.side==0)return say("沈砚秋靠着城墙，阵旗散落一地：“动手吧。”",[
    ["放他走",function(){art(ARTS[4]);addFav("syq",10);S().fl.syqAlly=0;done("syq","你放走了沈砚秋。他留下随身的【砚秋青旗】，云游四海。");return say("他把一面青色小旗插在你脚边：“欠你一条命。”")}],
    ["斩草除根",function(){call("learnFormation","gj");call("learnFormation","kl");call("addGold",GR(6));kill("syq","死于你的剑下，天机城的护城阵从此无人修补。");done("syq","沈砚秋身死。你从他的遗物中得到庚金杀阵、困龙阵阵图与大量灵石。")}]]);
   if(q.b.side==1)return say("周天星斗阵成，天机城上空星河倒悬。沈砚秋把星图交给你：“这是你应得的。”可你耳边总回响着天工城熄灭时那一声闷响。",[["收下周天星图",function(){art(ARTS[3]);call("addStat","道心",-2);S().fl.syqAlly=1;done("syq","星斗阵成，炉婆婆为护地火而死。得【周天星图】，道心-2。沈砚秋将在青云宗危难时来援。")}]]);
   return say("沈砚秋把星图与一面青旗一起交给你：“星斗阵护天机城，九宫是你的手笔，这两样都该归你。”",[["收下",function(){art(ARTS[3]);art(ARTS[4]);S().fl.syqAlly=1;addFav("lpp",10);done("syq","九宫代火，两全其美。得【周天星图】【砚秋青旗】。沈砚秋将在青云宗危难时来援。")}]])}}],
 fights:{lpp:function(q,w){if(w){kill("lpp","为守地火，死于你手。天工城万炉俱熄。");S().fl.fire="syq";if(DEF.lpp&&Q("lpp").s=="active")fail("lpp","炉婆婆死了。");next("syq")}else{q.b.side=0;log("炉婆婆一拐把你打出地火眼：“回去告诉他，想要地火，先拿我的命。”","r")}},
  duel:function(q,w){if(w)next("syq");else log("沈砚秋没有追击，只留下一句：“你还不配。”","r")}}
});

/* ---- 5 阿萤：萤火卦 ---- */
D({id:"ay",title:"萤火卦",npc:"ay",who:"阿萤@天机城→青云镇",stages:[
 {at:"ay",req:function(){return R()>=1&&fav("ay")>=20?"":"x"},
  go:function(){return say("阿萤收了卦摊，拽着你的袖子躲到墙角：“天机阁的人要挖我的眼睛……他们说这双眼能看见因果线，是阁里的东西。你带我走，好不好？”",[["“走。”",function(){start("ay");return say("她用力点头，眼睛亮得像萤火。")}],["“天机阁我惹不起。”",function(){return say("她松开手，低头收拾卦签。"+addFav("ay",-5))}]])}},
 {at:"ay",d:"带阿萤逃出天机城。",h:"天机城·阿萤。迷踪阵可悄无声息地出城。",
  go:function(){return say("城门口站着三名天机阁执律使。",[
   zOpt("mz","布迷踪阵，带她遁走",function(){next("ay");return say("白雾锁住城门，你们从执律使眼皮底下溜了出去。阿萤憋了一路，出城才笑出声。"+addFav("ay",10))}),
   ["护着她杀出去",function(){fight("ay","esc",{n:"天机阁执律使",l:EL(7),elite:true})}]])}},
 {at:"@青云镇",d:"护送阿萤到青云镇落脚。",h:"前往青云镇。",
  go:function(){return say("茶摊前，吴瞎子的竹板忽然停了。他侧着耳朵，颤声道：“这脚步声……萤儿？”阿萤愣住，哭着扑了上去——原来吴瞎子当年偷看的那一卦，算的正是她的命。",[["静静看着",function(){call("addStat","机缘",1);next("ay");return say("吴瞎子说：“我瞎了这双眼，换她多活几年。如今……该还了。”机缘+1。")}]])}},
 {at:"wxz",d:function(q){return"阿萤的眼睛开始灼痛。吴瞎子说需千年灵芝×2（四阶灵药）稳住眼脉"+(q.b.late?"——拖得太久，如今还需一枚四阶聚灵丹。":"；若布聚灵阵温养，一株即可。")},
  h:"带千年灵芝回青云镇找吴瞎子。",dl:12,rumor:[10,"青云镇的茶客说，吴瞎子茶摊上那个小姑娘，近来总拿布蒙着眼。"],
  miss:function(q){q.b.late=1},
  req:function(q){if(!yrs(q,2)&&!q.b.late)return"需再过些时日";var n=has("h:3");if(q.b.late&&!anyT("d:聚灵:",3))return"需四阶以上聚灵丹";return n>=1?"":"需千年灵芝"},
  go:function(q){var jl=anyT("d:聚灵:",3);return say("阿萤蒙着眼坐在茶摊后，“没事，我看得见……就是有点烫。”",[
   zOpt("jl","布聚灵阵温养眼脉（灵芝×1）",function(){take("h:3");if(q.b.late)take(jl);next("ay");return say("聚灵阵中，阿萤眼底的灼光慢慢退去。"+addFav("ay",10))}),
   ["以千年灵芝×2入药",function(){if(has("h:3")<2)return say("灵芝不够两株。");take("h:3",2);if(q.b.late)take(jl);next("ay");return say("药汤苦得她直吐舌头，眼睛却清亮了。"+addFav("ay",8))},has("h:3")<2],
   ["再想办法",function(){}]])}},
 {at:"wxz",d:"阿萤的眼疾已稳住。数年后再来青云镇看她。",h:"元婴期后回青云镇（吴瞎子的茶摊）。",req:function(q){return R()>=3&&yrs(q,4)?"":(R()<3?"需元婴期":"需再过些时日")},
  go:function(q){var lv=fav("ay");return say("吴瞎子已经故去，茶摊由阿萤接了过来。她长成了二十多岁的姑娘，竹板拍得比爷爷还响。“我算到你今天会来。”她托着腮看你，“我的因果线，有一大半缠在你身上。”",[
   ["“那便结为道侣。”（好感≥60）"+(window.RomanceModule&&!RomanceModule.canDao("ay")?"（缘分未至）":""),function(){if(window.RomanceModule)RomanceModule.questDao("ay");art(ARTS[5]);call("addStat","机缘",2);S().fl.dao="阿萤";call("setDao","阿萤");call("setAssist","ay",1);q.b.end="dao";kill("wxz","寿终正寝，临终前把竹板交给了孙女。");done("ay",(window.RomanceModule?"萤火为证，":"你与阿萤结为道侣，")+"得【萤火灯】，机缘+2。");return say("她把灯芯放进你掌心：“以后你走夜路，我替你照着。”")},lv<60||(window.RomanceModule&&!RomanceModule.canDao("ay"))],
   ["“做我的弟子吧。”",function(){tech("萤火流光");call("setAssist","ay",1);q.b.trib=1;q.b.end="tudi";kill("wxz","寿终正寝，临终前把竹板交给了孙女。");done("ay","阿萤拜你为师，传你《萤火流光》，此后每年为你卜一卦。")}],
   ["“回天机阁，拿回你的位置。”",function(){call("addStat","悟性",2);call("addStat","机缘",2);call("addRep","正道",5);q.b.end="ge";kill("wxz","寿终正寝，临终前把竹板交给了孙女。");done("ay","阿萤回到天机阁，二十年后成了阁主。悟性+2，机缘+2。");return say("“好。等我当了阁主，天机阁欠你的，一卦一卦还。”")}]])}}],
 fights:{esc:function(q,w){if(w){next("ay");log("你护着阿萤冲出了天机城。","g")}else log("执律使把阿萤拖回了天机阁。你仍可再去救她。","r")}},
 trib:function(q){if(call("chance",.25)){call("addStat","机缘",1);log("阿萤卜得一卦上上签，托纸鹤送来。机缘+1。","g")}else log("阿萤的纸鹤送来一卦：“诸事平安，记得吃饭。”","mu")}
});

/* ---- 6 石小锤：炉火少年 ---- */
D({id:"sxc",title:"炉火少年",npc:"sxc",who:"石小锤@天工城",stages:[
 {at:"sxc",req:function(){return R()>=1&&fav("sxc")>=15?"":"x"},
  go:function(){return say("石小锤红着脸搓手：“我、我想锻第一件法宝！可师父说学徒没资格碰玄铁……”",[["“材料我来出。”",function(){start("sxc");return say("“真的？！”他高兴得把锤子砸在了自己脚上。")}],["“先把基本功练好。”",function(){}]])}},
 {at:"sxc",d:"为石小锤备齐玄铁×3与二阶妖丹×1。",h:"天工城·石小锤。",req:function(){return has("o:2")>=3&&has("c:1")>=1?"":"需玄铁×3、二阶妖丹×1"},
  go:function(){return say("炉火烧了三天三夜。石小锤捧出一件歪歪扭扭的法宝，双手奉给你。",[["收下",function(){take("o:2",3);take("c:1");var g=gear(2,2);next("sxc");return say("“第一件，给你！”你得到【"+g+"】。"+addFav("sxc",12))}]])}},
 {at:"sxc",d:"听说宇文家砸了石小锤的炉子。回天工城看看。",h:"金丹期回天工城。",req:function(q){return R()>=2&&yrs(q,2)?"":(R()<2?"需金丹期":"需再过些时日")},
  rumor:[1,"天工城传来消息：宇文家要独占城东的地火炉位，几家小铺都被砸了。"],
  go:function(){var c=GR(2);return say("铺子一片狼藉。宇文家的供奉抱着胳膊：“这炉位宇文家要了，小崽子识相点。”石小锤咬着牙不吭声。",[
   ["替他出头",function(){fight("sxc","yw",{n:"宇文家供奉",l:EL(9),elite:true})}],
   ["赔他一座新炉（"+c+"灵石）",function(){if((call("gold")||0)<c)return say("灵石不够。");call("addGold",-c);next("sxc");return say("新炉子立起来那天，石小锤在炉壁上刻了你的名字。"+addFav("sxc",6))}]])}},
 {at:"sxc",d:"石小锤要锻造仙兵，需星陨铁×3。",h:"元婴期，带星陨铁（五阶矿材 o:4）×3回天工城。若会庚金杀阵，可以剑气淬锋。",req:function(){return R()>=3&&has("o:4")>=3?"":(R()<3?"需元婴期":"需星陨铁×3")},
  go:function(q){var fire=S().fl.fireHeir=="sxc";return say("石小锤已是天工城小有名气的匠师："+(fire?"“炉婆婆把地火交给了我，这回能锻真家伙了！”":dead("lpp")?"“地火熄了……只能拿普通炉火凑合。”":"“我想锻一柄真正的仙兵。”"),[
   zOpt("gj","布庚金杀阵，以剑气淬锋",function(){take("o:4",3);q.b.gj=1;next("sxc");return say("庚金剑气在炉口盘旋九周，剑胚发出一声长鸣。“两年后来取！”")}),
   ["交给他慢慢锻",function(){take("o:4",3);q.b.gj=fire?1:0;next("sxc");return say("“两年后来取！”")}]])}},
 {at:"sxc",d:"两年后回天工城取剑。",h:"天工城·石小锤。",req:function(q){return yrs(q,2)?"":"剑尚未出炉"},
  go:function(q){var a=q.b.gj?ARTS[6]:ARTS[7];return say("石小锤双手捧剑："+(q.b.gj?"“破军！我这辈子最好的一剑。”":"“小锤剑。我尽力了。”")+"他犹豫了一下，“我……还能跟着你学吗？”",[
   ["收他为徒",function(){art(a);q.b.trib=1;done("sxc","得【"+a.n+"】。石小锤拜你为师，此后年年送来矿材。")}],
   ["“你该开宗立派了。”",function(){art(a);var g=gear(T()+1,3);done("sxc","得【"+a.n+"】与【"+g+"】。石小锤开了自己的铸剑坊。")}]])}}],
 fights:{yw:function(q,w){if(w){next("sxc");call("addRep","正道",5);log("宇文家供奉狼狈而逃，再不敢来。","g");addFav("sxc",10)}}},
 trib:function(q){var t=Math.min(8,T()+1);call("addItem","o:"+t,2);log("徒弟石小锤送来"+call("itemName","o:"+t)+"×2。","g")}
});

/* ---- 7 炉婆婆：地火将熄 ---- */
D({id:"lpp",title:"地火将熄",npc:"lpp",who:"炉婆婆@天工城",stages:[
 {at:"lpp",req:function(){return R()>=2&&fav("lpp")>=15&&!dead("lpp")?"":"x"},
  go:function(){return say("炉婆婆盯着地火：“我守这口火三百一十年，寿元只剩二十来年了。近来火里有东西在偷吃根脉——赤焰谷那头炎魔。”",[["“我去斩了它。”",function(){start("lpp");return say("“去吧。别死，死了没人给我送终。”")}],["“婆婆保重。”",function(){}]])}},
 {at:"@赤焰谷",d:"去赤焰谷斩杀偷食地火根脉的炎魔·焚心。",h:"东域赤焰谷。困龙阵可锁住炎魔。",
  go:function(){return say("岩浆翻涌，一头浑身裂纹的炎魔正趴在地脉上吮吸火精。",[
   zOpt("kl","布困龙阵锁住炎魔",function(){fight("lpp","yan",{n:"炎魔·焚心（被困）",l:EL(12),boss:true,m:.85})}),
   ["直接动手",function(){fight("lpp","yan",{n:"炎魔·焚心",l:EL(12),boss:true})}]])}},
 {at:"lpp",d:"炎魔已除。回天工城向炉婆婆复命。",h:"天工城·炉婆婆。",
  go:function(q){var yk=anyT("d:延寿:",0);var sx=Q("sxc").s;return say("炉婆婆拄着拐：“火保住了。可我走后，谁来守？”",[
   ["“交给石小锤。”"+(sx?"":"（需已结识石小锤的任务）"),function(){S().fl.fireHeir="sxc";q.b.heir="sxc";next("lpp");return say("“那孩子手上的疤，比我年轻时还多。好。”"+addFav("sxc",10))},!sx],
   ["“我来守。”",function(){q.b.heir="me";call("addStat","根骨",2);next("lpp");return say("她让你在地火里站了七天七夜。出来时，你的筋骨像是重新铸过。根骨+2。")}],
   ["献上延寿丹，请婆婆多守几年"+(yk?"":"（需延寿丹）"),function(){take(yk);q.b.life=1;next("lpp");return say("“多活几十年？那得多看几十年你们这些小崽子胡闹。”她嘴上骂，却把丹药吞了。"+addFav("lpp",15))},!yk]])}},
 {at:"lpp",d:function(q){return q.b.life?"炉婆婆服了延寿丹。多年后再来看她。":"炉婆婆寿元将尽。记得回天工城见她最后一面。"},h:"天工城·炉婆婆。",
  req:function(q){var w=q.b.life?15:6;return yrs(q,w)?"":"尚需"+(w-(YR()-q.y))+"年"},
  rumor:[function(q){return q.b.life?14:5},"天工城的匠人们说，看守地火的那位老婆婆，近来总坐在火边打盹，一睡就是一整天。"],
  go:function(q){return say(q.b.life?"炉婆婆还活着，背更驼了。她把赤铜拐塞给你：“我用不着它了，你天天往外跑，比我更需要。”":"炉婆婆靠在地火边，气息微弱：“火……交出去了。拐杖你拿着，别哭，三百多岁了，够本。”",[["接过赤铜拐",function(){art(ARTS[8]);if(!q.b.life)kill("lpp","寿终于地火之畔，享年三百三十一岁。");else call("addLife",10);done("lpp",q.b.life?"炉婆婆仍健在，赠你【赤铜拐】并以地火为你洗髓，寿元+10年。":"炉婆婆寿终，留下【赤铜拐】。")}]])}}],
 fights:{yan:function(q,w){if(w){next("lpp");log("炎魔·焚心伏诛，地火重新旺了起来。","g")}}}
});

/* ---- 8 秦校尉：宫墙暗影 ---- */
D({id:"qxw",title:"宫墙暗影",npc:"qxw",who:"秦校尉@天都城",stages:[
 {at:"qxw",req:function(){return R()>=2?"":"x"},
  go:function(){return say("秦校尉把你拉到箭楼上：“暗卫统领莫寒近来与西域来客往来甚密。我无凭无据，动不了他。你是江湖人，替我去黄沙城查一查。”",[["“好。”",function(){start("qxw")}],["“朝堂之事，不便插手。”",function(){}]])}},
 {at:"@黄沙城",d:"在黄沙城截获暗卫与魔道往来的密信。",h:"前往黄沙城。",
  go:function(){return say("黑市深处，一个蒙面人正把一只蜡封竹筒递给血袍人。",[["截下密信",function(){fight("qxw","spy",{n:"暗卫密使",l:EL(9),elite:true})}]])}},
 {at:"qxw",d:"将密信交给秦校尉。",h:"天都城·秦校尉。",
  go:function(q){return say("密信写得明白：祭天大典之日，暗卫统领莫寒将刺杀太子，迎血煞渊入京。你刚放下信，一名暗卫从梁上落下，奉上一只金匣：“统领说，事成之后，天都城一半的拍卖行归你。”",[
   ["“我站秦校尉这边。”",function(){q.b.side=1;next("qxw");return say("秦校尉握刀的手青筋暴起：“大典之日，同进同退。”"+addFav("qxw",10))}],
   ["收下金匣，投莫寒",function(){q.b.side=0;call("addGold",GR(4));next("qxw");return say("暗卫无声退去。秦校尉还在灯下研究密信，没注意到你的眼神。")}]])}},
 {at:"@天都城",d:function(q){return q.b.side?"祭天大典之日，阻止莫寒刺杀太子。":"祭天大典之日，替莫寒除掉秦校尉。"},h:"元婴期，一年后回天都城。困龙阵可困住莫寒。",
  req:function(q){return R()>=3&&yrs(q,1)?"":(R()<3?"需元婴期":"大典未至")},rumor:[0,"天都城张灯结彩，钦天监择定了祭天大典的吉日。"],
  go:function(q){if(!q.b.side)return say("祭坛下，秦校尉看见你拔剑，愣住了：“……为什么？”",[["动手",function(){fight("qxw","qin",{n:"禁军校尉秦锋",l:EL(LV()),elite:true})}]]);
   return say("祭坛上钟鼓齐鸣，莫寒的袖中寒光一闪——",[zOpt("kl","布困龙阵困住莫寒",function(){fight("qxw","mo",{n:"暗卫统领莫寒（被困）",l:EL(16),boss:true,m:.85})}),["拦在太子身前",function(){fight("qxw","mo",{n:"暗卫统领莫寒",l:EL(16),boss:true})}]])}},
 {at:function(q){return q.b.side?"qxw":"@天都城"},d:"大典风波已定。",h:"天都城。",
  go:function(q){if(q.b.side)return say("秦校尉已升任禁军统领。他把一枚虎符按在你手里：“天都城的门，永远为你开着。”",[["收下虎符",function(){art(ARTS[9]);call("addRep","正道",20);q.b.trib=1;done("qxw","莫寒伏诛，秦锋升任禁军统领。得【禁军虎符】，正道+20，此后每年送来俸金。")}]]);
   return say("莫寒如约兑现了承诺，还把暗卫秘传的杀术抄给了你。可天都城里，再没有那个站得比城墙还直的人。",[["收下",function(){tech("暗影杀");call("addGold",GR(10));call("addRep","魔道",20);call("addRep","正道",-20);done("qxw","你投靠莫寒，秦锋身死。得《暗影杀》与巨额灵石，魔道+20，正道-20。")}]])}}],
 fights:{spy:function(q,w){if(w){next("qxw");log("你截下了蜡封竹筒。","g")}},
  mo:function(q,w){if(w){next("qxw");log("莫寒伏诛，太子毫发无伤。","g")}else log("莫寒趁乱遁走，大典延期。你仍可再战。","r")},
  qin:function(q,w){if(w){kill("qxw","死在祭坛之下，至死握着刀。");next("qxw")}}},
 trib:function(q){var g=GR(1);call("addGold",g);log("禁军统领秦锋派人送来俸金"+g+"灵石。","g")}
});

/* ---- 9 陆观星：星落之劫 ---- */
D({id:"lgx",title:"星落之劫",npc:"lgx",who:"陆观星@天都城",stages:[
 {at:"lgx",req:function(){return R()>=3?"":"x"},
  go:function(){return say("陆观星仰着头：“我看见两件事。一，血月将升，太古遗迹的魔神残念会借月聚形。二，五年之后，我自己的化神天劫——我过不去。”",[["“先镇残念，再替你护法。”",function(){start("lgx")}],["“天命难违。”",function(){}]])}},
 {at:"@太古遗迹",d:"血月之下，镇压太古遗迹的魔神残念。",h:"前往上古太古遗迹。九宫渡劫阵可不战而镇。",
  go:function(){return say("血月当空，断碑间的黑雾凝成一尊无面魔影。",[
   zOpt("jg","以九宫渡劫阵镇压残念",function(){call("addExp",.4);next("lgx");return say("九宫阵转，雷光如锁，魔影在惨叫中崩散。修为大进。")}),
   ["以剑斩之",function(){fight("lgx","can",{n:"魔神残念·聚形",l:EL(18),boss:true})}]])}},
 {at:"lgx",d:"残念已镇。回天都城，陆观星请你为他的天劫护法。",h:"天都城·陆观星。",
  go:function(){var k=call("knowsFormation","jg");return say("陆观星把一卷星图交给你："+(k?"“你会九宫阵？那我的命，就交给你了。”":"“这是九宫渡劫阵。五年后，我的命就交给你了。”"),[["应下",function(){if(!k)call("learnFormation","jg");next("lgx")}]])}},
 {at:"lgx",d:"陆观星的化神天劫将至。届时为他护法（需九宫渡劫阵及阵旗×9）。",h:"五年后回天都城。",
  req:function(q){return yrs(q,5)?"":"天劫尚有"+(5-(YR()-q.y))+"年"},rumor:[4,"钦天监上空连日聚着一团不散的雷云，京中百姓纷纷焚香。"],
  go:function(q){return say("观星台上劫云压顶，第一道雷已经劈下。",[
   zOpt("jg","布九宫渡劫阵为他挡劫",function(){q.b.ok=1;next("lgx");return say("九宫阵吞下了七十二道雷。劫云散去，陆观星的白发里多了几根黑丝——化神成了。")}),
   ["以肉身硬抗余雷",function(){call("hurt",.6);q.b.ok=call("chance",.35+stat("道心")/100)?1:0;next("lgx");return say(q.b.ok?"你被劈得焦黑，可他撑过来了。":"最后一道雷落下，观星台塌了。")}],
   ["袖手旁观",function(){q.b.ok=0;next("lgx");return say("你站在台下，看着他被雷光吞没。")}]])}},
 {at:"lgx",d:"天劫已过。",h:"天都城。",go:function(q){
   if(q.b.ok)return say("化神后的陆观星第一次低头看你：“原来地上的人，也是会发光的。”",[["收下观星盘",function(){art(ARTS[10]);call("addStat","悟性",2);done("lgx","陆观星化神成功，赠你【观星盘】，悟性+2。")}]]);
   return say("钦天监为他立了衣冠冢。整理遗物时，你找到一页写给你的星图：“星陨之处，自有新星。”",[["收下遗稿",function(){if(!dead("lgx"))kill("lgx","陨于化神天劫。");tech("星陨");call("addStat","悟性",1);call("addStat","道心",2);done("lgx","陆观星陨落，遗稿传你《星陨》，悟性+1，道心+2。")}]])}}],
 fights:{can:function(q,w){if(w){next("lgx");log("魔神残念散作黑雨。","g")}}}
});

/* ---- 10 岩朵：图腾少年 ---- */
D({id:"yd",title:"图腾少年",npc:"yd",who:"岩朵@百蛮城",stages:[
 {at:"yd",req:function(){return R()>=1?"":"x"},
  go:function(){return say("岩朵擦着骨弓：“巫族男儿十六岁要独猎十万大山的巨猿王，我……我想请你在旁边看着。就看着！”",[["“走。”",function(){start("yd")}],["“下回吧。”",function(){}]])}},
 {at:"@十万大山",d:"陪岩朵在十万大山猎杀巨猿王。",h:"南域十万大山。困龙阵可生擒巨猿王，给岩朵做灵兽。",
  go:function(q){return say("林子里一声咆哮，巨猿王拍着胸口冲了出来。岩朵的手在抖。",[
   zOpt("kl","布困龙阵生擒巨猿王",function(){q.b.ape=1;next("yd");return say("巨猿王被锁在阵中，岩朵用图腾符驯服了它。“它是我的了！”"+addFav("yd",12))}),
   ["与他合力猎杀",function(){fight("yd","ape",{n:"巨猿王",l:EL(10),elite:true})}]])}},
 {at:"yd",d:"蛮王暴虐，岩朵另有打算。金丹期后回百蛮城。",h:"百蛮城·岩朵。",req:function(q){return R()>=2&&yrs(q,2)?"":(R()<2?"需金丹期":"需再过些时日")},
  go:function(q){return say("岩朵已是部落第一勇士："+(q.b.ape?"巨猿王蹲在他身后。":"")+"“蛮王把三个部落的孩子拿去炼蛊。我要反了他。”乌婆婆在一旁抽着烟：“小子，蛮王背后是十万大山的蛊王。”",[
   ["“我助你夺位。”",function(){q.b.p=1;next("yd")}],["“从长计议。”",function(){q.b.p=0;next("yd");return say("岩朵不甘地攥紧拳头，但还是点了头。")}]])}},
 {at:"@百蛮城",d:function(q){return q.b.p?"与岩朵一同推翻蛮王。":"蛮王察觉了岩朵的心思，部落被血洗。去百蛮城找蛮王算账。"},h:"元婴期后回百蛮城。",req:function(){return R()>=3?"":"需元婴期"},
  go:function(q){return say(q.b.p?"王座前，蛮王掀翻酒案：“岩朵，你也配？”":"你赶到时，岩朵的部落只剩焦土。他满脸血泪站在王宫前。",[["斩杀蛮王",function(){fight("yd","king",{n:"蛮王",l:EL(15),boss:true})}]])}},
 {at:"yd",d:"岩朵成了新的蛮王。五年后去看他——蛊王的本命蛊正在侵蚀他。",h:"五年后回百蛮城。可带清心丹，或四阶以上灵药请乌婆婆以蛊克蛊。",
  req:function(q){return yrs(q,5)?"":"需再过些时日"},rumor:[4,"南疆商人说，百蛮城的新王脾气越来越暴，额上的图腾红得发黑。"],
  go:function(q){var qx=anyT("d:清心:",0),hb=anyT("h:",3);return say("王座上的岩朵双目赤红，额上图腾像活物一样蠕动：“……救我，或者杀了我。”",[
   ["以清心丹为他祛蛊"+(qx?"":"（需清心丹）"),function(){take(qx);return saved()},!qx],
   ["请乌婆婆以蛊克蛊（献四阶以上灵药）"+(hb?"":"（需灵药）"),function(){take(hb);addFav("wpp",10);return saved()},!hb],
   ["“对不住。”拔剑",function(){fight("yd","mad",{n:"蛊化蛮王·岩朵",l:EL(LV()+1),boss:true})}]]);
   function saved(){art(ARTS[11]);call("addRep","妖族",10);q.b.trib=1;done("yd","岩朵祛蛊重生，赠你【图腾骨弓】，百蛮城永为盟友，年年进贡。");return say("黑血吐尽，岩朵跪在你面前：“这条命是你的。百蛮城，也是你的。”")}}}],
 fights:{ape:function(q,w){if(w){next("yd");addFav("yd",8);log("巨猿王倒下，岩朵割下它的脊骨，说要做一张弓。","g")}},
  king:function(q,w){if(w){next("yd");log("蛮王伏诛，岩朵被百族推上了王座。","g")}},
  mad:function(q,w){if(w){kill("yd","死于你的剑下，临终前说了声谢谢。");art(ARTS[12]);done("yd","岩朵蛊化而死，留下【赤图腾】。")}}},
 trib:function(q){var t=T();call("addItem","h:"+t,2);log("百蛮城岩朵派人送来"+call("itemName","h:"+t)+"×2。","g")}
});

/* ---- 11 云裳：碧海孤剑 ---- */
D({id:"ycs",title:"碧海孤剑",npc:"ycs",who:"云裳@东海蓬莱",stages:[
 {at:"ycs",req:function(){return R()>=2?"":"x"},
  go:function(){return say("云裳望着海面：“黑潮里有海妖在集结，蓬莱的守岛修士只剩我一个。你若愿意，留下来帮我守一夜。”",[["“守。”",function(){start("ycs")}],["“我还有事。”",function(){}]])}},
 {at:"@东海蓬莱",d:"与云裳一同击退海妖潮。",h:"东海蓬莱。四象护身阵可护住岛上散修。",
  go:function(q){return say("午夜潮声如雷，海妖统领踏浪而来。",[
   zOpt("sx","布四象护身阵护住全岛",function(){q.b.z=1;fight("ycs","sea",{n:"海妖统领",l:EL(13),elite:true,m:.9})}),
   ["并肩迎战",function(){fight("ycs","sea",{n:"海妖统领",l:EL(13),elite:true})}]])}},
 {at:"ycs",d:"鲲鹏幼崽暴走，云裳为护岛重伤。",h:"元婴期后回东海蓬莱。聚灵阵可为她续命。",req:function(q){return R()>=3&&yrs(q,2)?"":(R()<3?"需元婴期":"需再过些时日")},
  rumor:[1,"蓬莱渔民说，海上有只大得遮天的雏鸟，已经掀翻了三条船。"],
  go:function(q){var hk=anyT("d:回春:",0);return say("云裳倒在礁石上，胸口一道爪痕深可见骨，海风终于吹乱了她的衣角。",[
   zOpt("jl","布聚灵阵为她续命",function(){next("ycs");return say("灵气汇入伤口，她睁开眼：“欠你的。”"+addFav("ycs",15))}),
   ["喂她回春丹"+(hk?"":"（需回春丹）"),function(){take(hk);q.b.scar=1;next("ycs");return say("她保住了命，左手却再也握不稳剑。"+addFav("ycs",8))},!hk]])}},
 {at:"@东海蓬莱",d:"斩杀暴走的鲲鹏幼崽。",h:"东海蓬莱。",go:function(){return say("鲲鹏幼崽遮天蔽日地压下来。",[["迎战",function(){fight("ycs","kun",{n:"鲲鹏幼崽",l:EL(17),boss:true})}]])}},
 {at:"@龙宫遗址",d:"老龙王残魂欲引海水淹没蓬莱。与云裳同赴龙宫遗址。",h:"化神期后前往海外龙宫遗址。",req:function(){return R()>=4?"":"需化神期"},
  go:function(){return say("沉没的龙宫里，老龙王残魂盘踞王座：“蓬莱本是我龙族的岛！”云裳的剑先你一步出了鞘。",[["并肩一战",function(){fight("ycs","dragon",{n:"老龙王残魂",l:EL(23),boss:true})}]])}},
 {at:"ycs",d:"龙宫之患已除。去见云裳。",h:"东海蓬莱·云裳。",go:function(q){var lv=fav("ycs");return say("海边，云裳第一次笑了："+(q.b.scar?"“左手废了，右手还能握剑。”":"")+"“守了三百年岛，头一回觉得有人在身后。”",[
   ["“往后，我陪你守。”（好感≥60）"+(window.RomanceModule&&!RomanceModule.canDao("ycs")?"（缘分未至）":""),function(){if(window.RomanceModule)RomanceModule.questDao("ycs");art(ARTS[13]);S().fl.dao=S().fl.dao||"云裳";if(S().fl.dao=="云裳")call("setDao","云裳");call("setAssist","ycs",1);done("ycs",(window.RomanceModule?"情定蓬莱，":"与云裳结为道侣，")+"得【碧海潮生剑】。")},lv<60||(window.RomanceModule&&!RomanceModule.canDao("ycs"))],
   ["“以剑相交，足矣。”",function(){tech("潮生剑诀");call("setAssist","ycs",1);call("addStat","道心",2);done("ycs","与云裳结为剑友，得《潮生剑诀》，道心+2。")}]])}}],
 fights:{sea:function(q,w){if(w){next("ycs");addFav("ycs",10);log("海妖退去，"+(q.b.z?"岛上无一人伤亡。":"云裳的白衣染满了血。"),"g")}},
  kun:function(q,w){if(w){next("ycs");log("鲲鹏幼崽坠入深海。","g")}},
  dragon:function(q,w){if(w){next("ycs");log("老龙王残魂消散，海水退去。","g")}}}
});

/* ====================================================================== */
/*                             奇遇事件链                                  */
/* ====================================================================== */
/* C1 季无涯的遗泽 */
D({id:"c_jwy",title:"无涯遗泽",chain:1,who:"季无涯（已故）→季小满@东海蓬莱",stages:[
 {ev:{z:[1,2,3,4],if:function(){return R()>=1&&!Q("c_jwy").s},t:"荒道旁，一个白发剑修靠着枯树，胸口插着半截黑刃。他抬起眼：“道友……能听我说几句话么？”"},
  go:function(){return say("“我叫季无涯，被黑煞宗追杀至此。我女儿季小满在东海蓬莱……替我把剑匣交给她。”他咳出一口黑血，“匣中有我洞府的钥匙。”",[
   ["“我答应你。”",function(){start("c_jwy");return say("他笑了笑，闭上了眼。")}],
   ["夺下储物袋，扬长而去",function(){var q=Q("c_jwy");call("addGold",GR(3));call("addStat","道心",-2);q.s="failed";q.end="你夺走了季无涯的储物袋。道心-2。";log("你夺走储物袋，季无涯的眼睛一直睁着。道心-2。","r")}]])}},
 {at:"@东海蓬莱",d:"把季无涯的剑匣交给他的女儿季小满。",h:"前往东海蓬莱。",
  go:function(){return say("季小满接过剑匣，指尖拂过三十六道剑痕，没哭：“他欠我一个解释。……谢谢你。洞府的钥匙，你拿去吧，我不想要他的东西。”",[["收下钥匙",function(){call("addStat","道心",2);next("c_jwy");return say("道心+2。离开时你察觉身后有人跟踪。")}]])}},
 {at:"@*",d:"黑煞宗追魂使循着剑匣的气息找上了你。",h:"任意地点历练时触发。",req:function(){return R()>=2?"":"需金丹期"},
  go:function(){return say("黑雾中走出一个戴骨面具的人：“季无涯的钥匙，交出来。”",[["拔剑",function(){fight("c_jwy","hunter",{n:"黑煞宗追魂使",l:EL(LV()),elite:true})}]])}},
 {at:"@极北冰原",d:"凭钥匙打开季无涯在极北冰原的洞府。",h:"前往北域极北冰原。迷踪阵可破洞府幻阵。",
  go:function(){return say("冰壁上的洞府被一层幻阵笼罩。",[
   zOpt("mz","以迷踪阵反推幻阵",function(){return reward(1)}),
   ["硬闯禁制",function(){call("hurt",.35);return reward(0)}]]);
   function reward(z){tech("无涯剑诀");art(ARTS[17]);var g=z?gear(T(),2):"";done("c_jwy","得《无涯剑诀》【无涯剑匣】"+(g?"与【"+g+"】":"")+"。");return say("洞府石壁上刻满剑痕。最深的一道旁写着：“小满，爹没脸见你。”")}}}],
 fights:{hunter:function(q,w){if(w){next("c_jwy");log("追魂使的骨面具碎了。","g")}}}
});
/* C2 过客 */
D({id:"c_gk",title:"天涯过客",chain:1,who:"醉汉→炼虚前辈「无归」",stages:[
 {ev:{l:["天机城","天都城","东海蓬莱","黄沙城","百蛮城","天工城"],if:function(){return R()>=2&&!Q("c_gk").s},t:"酒楼门口，一个衣衫褴褛的醉汉拦住你：“小友，请老夫喝一壶？”"},
  go:function(){var c=GR(.5);return say("他的葫芦空了，眼睛却清亮得吓人。",[["请他一壶（"+c+"灵石）",function(){if((call("gold")||0)<c)return say("你摸遍储物袋也凑不齐酒钱。");call("addGold",-c);start("c_gk");return say("他喝完抹嘴：“好酒。一年后，还在这种地方等你。”")}],["绕开",function(){}]])}},
 {at:"@*",d:"那个醉汉说一年后会再来找你。",h:"一年后在任意城中历练。",req:function(q){return yrs(q,1)&&(call("locations")||{})[call("loc")]&&(call("locations")[call("loc")].shop)?"":"需一年后身处城中"},
  go:function(){return say("醉汉又出现了：“老夫缺三颗赤阳果下酒，你可有？”",[
   ["奉上赤阳果×3",function(){take("h:2",3);next("c_gk");return say("他嚼着果子：“不错。再过些年，你到元婴，去东海蓬莱找我。”")},has("h:2")<3],
   ["“没有。”",function(){return say("“那就下次。”他晃悠悠走了。")}]])}},
 {at:"@东海蓬莱",d:"去东海蓬莱赴醉汉之约。",h:"元婴期后前往东海蓬莱。",req:function(){return R()>=3?"":"需元婴期"},
  go:function(){return say("海边，醉汉褪去破袍，一身清气冲霄：“我叫无归，炼虚之身，路过此界，去昆仑天墟叩门。你请我喝了酒，我还你一样东西。”",[
   ["延寿六十年",function(){call("addLife",60);done("c_gk","无归为你续命六十年。")}],
   ["开悟（悟性+3）",function(){call("addStat","悟性",3);done("c_gk","无归一指点在你眉心，悟性+3。")}],
   ["他的旧斗笠",function(){art(ARTS[14]);done("c_gk","无归把斗笠扣在你头上：【过客斗笠】。")}]])}}]
});
/* C3 玄牝秘境 */
D({id:"c_mj",title:"玄牝秘境",chain:1,who:"钱管事@天机城 / 阿古@黄沙城",stages:[
 {at:"qgs",alt:"ag",req:function(){return R()>=2?"":"x"},
  go:function(){var c=GR(4),who=call("loc")=="黄沙城";return say(who?"阿古眯着眼：“秘境令？那是给有钱人的。我知道沙暴底下有条缝，敢不敢走？”":"钱管事搓着手：“玄牝秘境令，最后一块，"+c+"灵石。”",[
   who?["跟阿古走沙暴缝",function(){call("hurt",.25);start("c_mj");return say("沙暴把你刮得遍体鳞伤，但你确实站在了秘境门口。")}]:["买下秘境令",function(){if((call("gold")||0)<c)return say("“没钱？那就别耽误我做生意。”");call("addGold",-c);start("c_mj")}],["算了",function(){}]])}},
 {at:"@白骨荒漠",d:"进入白骨荒漠下的玄牝秘境第一层。",h:"西域白骨荒漠。",go:function(){return say("秘境第一层，石傀守门。",[["破门",function(){fight("c_mj","l1",{n:"秘境守门石傀",l:EL(LV()),elite:true})}]])}},
 {at:"@白骨荒漠",d:"秘境第二层：迷阵。",h:"白骨荒漠。迷踪阵可反推阵路，否则凭悟性推演。",go:function(){return say("第二层是一片会移动的骨林，走十步就会回到原地。",[
   zOpt("mz","以迷踪阵反推阵路",function(){call("addItem","h:"+T(),3);next("c_mj");return say("你以阵破阵，还在骨林深处找到几株灵药。")}),
   ["凭悟性推演",function(){if(call("chance",Math.min(.85,stat("悟性")/40))){next("c_mj");return say("你看穿了骨林的规律。")}call("hurt",.3);return say("你在骨林里迷了三天，被骨刺所伤。（可再试）")}]])}},
 {at:"@白骨荒漠",d:"秘境第三层：秘境之灵。",h:"白骨荒漠。困龙阵可困住秘境之灵。",go:function(){return say("最深处，一团无形的灵光凝成人形：“三百年了，又来一个贪心的。”",[
   zOpt("kl","布困龙阵困住它",function(){fight("c_mj","l3",{n:"秘境之灵（被困）",l:EL(LV()+2),boss:true,m:.85})}),
   ["动手",function(){fight("c_mj","l3",{n:"秘境之灵",l:EL(LV()+2),boss:true})}]])}},
 {at:"@白骨荒漠",d:"秘境之灵已散，取走秘境的馈赠。",h:"白骨荒漠。",go:function(){return say("灵光散去，留下一颗珠子和一汪灵泉。只能取一样。",[
   ["取玄牝珠",function(){art(ARTS[15]);done("c_mj","得【玄牝珠】。")}],["入灵泉淬体",function(){call("addStat","根骨",3);call("addLife",30);done("c_mj","灵泉洗髓，根骨+3，寿元+30年。")}]])}}],
 fights:{l1:function(q,w){if(w)next("c_mj")},l3:function(q,w){if(w)next("c_mj")}}
});
/* C4 血祭青云（魔修阴谋 → 护宗大战） */
D({id:"c_mx",title:"血祭青云",chain:1,who:"周执事@青云镇 / 青云宗",stages:[
 {ev:{l:["天机城","青云镇","天都城"],if:function(){return call("sect")>=1&&R()>=2&&!Q("c_mx").s},t:"街角，一个形迹可疑的人撞了你一下，袖中掉出一枚血红的蜡丸，上面印着青云宗的山门图。"},
  go:function(){return say("那人见蜡丸掉落，拔腿就跑。",[["追",function(){Q("c_mx").s="active";Q("c_mx").st=0;fight("c_mx","spy",{n:"魔道探子",l:EL(LV()),elite:true})}],["报给宗门了事",function(){start("c_mx")}]])}},
 {at:function(){return dead("zzs")?"@青云宗":"zzs"},d:"破译血红蜡丸。",h:function(){return dead("zzs")?"回青云宗。":"青云镇·周执事。"},
  go:function(){var han=S().fl.han&&!S().fl.hanDead;return say("蜡丸里的密文被破译：血煞渊将于十年内发动“血祭大阵”，以青云宗七十二峰为祭坛。"+(han?"更可怕的是，密文提到宗内接应人——传功长老韩崇。":"宗内的内应，已被肃清。"),[["誓守山门",function(){next("c_mx");return say("执法堂发下密令：先去血煞魔渊，毁掉血祭阵眼。")}]])}},
 {at:"@血煞魔渊",d:"潜入血煞魔渊，毁掉血祭大阵的阵眼。（放弃也可，但护宗之战会更惨烈）",h:"元婴期后前往血煞魔渊。庚金杀阵可斩断阵眼。",req:function(){return R()>=3?"":"需元婴期"},
  go:function(q){return say("血池中央，一根缠满锁链的骨柱正吞吐血光。",[
   zOpt("gj","以庚金杀阵斩断阵眼",function(){q.b.cut=1;next("c_mx");return say("金气如瀑，骨柱齐根断裂。")}),
   ["潜入焚毁阵图",function(){fight("c_mx","eye",{n:"血祭护法",l:EL(LV()+1),elite:true})}],
   ["放弃，回宗备战",function(){q.b.cut=0;next("c_mx");return say("你悄然退走。血光依旧。")}]])}},
 {at:"@青云宗",d:"血煞渊大军压境。回青云宗，守住山门！",h:"青云宗。每一波都可用阵法：四象护身、困龙、九宫。",
  req:function(q){return yrs(q,1)?"":"魔军尚在集结"},rumor:[0,"青云镇外夜夜有血色流光掠过，镇上的人说，魔渊的人要来了。"],
  go:function(q){var m=mxMul(q);return say("血云遮天，魔修如潮涌向七十二峰。"+(S().fl.syqAlly?"天边一道星光落下——沈砚秋带着周天星斗阵来援！":"")+"（敌势×"+m.toFixed(2)+"）第一波：魔修先锋。",[
   zOpt("sx","布四象护身阵护住山门",function(){q.b.sx=1;fight("c_mx","w1",{n:"血煞先锋",l:EL(LV()),elite:true,m:mxMul(q)})}),
   ["迎战先锋",function(){fight("c_mx","w1",{n:"血煞先锋",l:EL(LV()),elite:true,m:mxMul(q)})}]])}},
 {at:"@青云宗",d:"守住了第一波。魔将压上，第二波来袭。",h:"青云宗。",go:function(q){return say("魔将擎着血旗踏上山门石阶。",[
   zOpt("kl","布困龙阵困住魔将",function(){q.b.kl=1;fight("c_mx","w2",{n:"血煞魔将",l:EL(LV()+1),boss:true,m:mxMul(q)*.85})}),
   ["死战",function(){fight("c_mx","w2",{n:"血煞魔将",l:EL(LV()+1),boss:true,m:mxMul(q)})}]])}},
 {at:"@青云宗",d:"血影魔君亲临。最后一战。",h:"青云宗。",go:function(q){return say("天穹裂开，血影魔君从血云中走出：“青云宗，今日除名。”",[
   zOpt("jg","以九宫渡劫阵加持护山大阵",function(){fight("c_mx","w3",{n:"血影魔君",l:EL(LV()+2),boss:true,m:mxMul(q)*.85})}),
   ["拔剑",function(){fight("c_mx","w3",{n:"血影魔君",l:EL(LV()+2),boss:true,m:mxMul(q)})}]])}}],
 fights:{spy:function(q,w){if(w){q.s="active";next("c_mx",1);log("你追上探子，夺回蜡丸。","g")}else{start("c_mx")}},
  eye:function(q,w){if(w){q.b.cut=1;next("c_mx")}},
  w1:function(q,w){w?next("c_mx"):mxFail()},w2:function(q,w){w?next("c_mx"):mxFail()},
  w3:function(q,w){if(!w)return mxFail();art(ARTS[16]);call("addContrib",SBv(40));call("addRep","正道",30);done("c_mx","你守住了青云宗！得【青云护山印】，正道+30，宗门贡献大增。")}}
});
function mxMul(q){var m=1.05;if(q.b.cut)m-=.12;if(S().fl.han&&!S().fl.hanDead)m+=.12;if(S().fl.syqAlly)m-=.08;if(q.b.sx)m-=.08;return Math.max(.75,m)}
function mxFail(){var q=Q("c_mx");if(q.s!="active")return;call("addRep","正道",-10);fail("c_mx","山门失守，七十二峰燃了三天三夜。青云宗元气大伤。")}
/* C5 残魂玄胤 */
D({id:"c_xy",title:"残魂玄胤",chain:1,who:"上古残魂·玄胤",stages:[
 {ev:{z:[6],r:1,if:function(){return R()>=3&&!Q("c_xy").s},t:"断碑下，一缕苍白的残魂向你伸出手：“后生，借你的法宝栖身。我以上古传承相报。”"},
  go:function(){return say("残魂自称玄胤，太古时的剑修。",[["允其栖身",function(){start("c_xy")}],["拒绝",function(){return say("残魂叹息着沉入地下。")}]])}},
 {at:"@none",d:function(q){return"玄胤要你以杀伐养魂：斩敌 "+(q.k||0)+"/20。"},h:"斩杀任意敌人。"},
 {at:"@*",d:"玄胤的气息越来越强，识海中常有低语。",h:"化神期后，任意地点历练时触发。",req:function(){return R()>=4?"":"需化神期"},
  go:function(){return say("识海轰然震动，玄胤狞笑：“你的肉身，我收下了！”",[
   ["以道心镇压",function(){if(call("chance",.3+stat("道心")/50)){next("c_xy");return end()}return say("你没能压住它！",[["与它在识海中厮杀",function(){fight("c_xy","soul",{n:"玄胤残魂",l:EL(LV()),boss:true})}]])}],
   ["与它在识海中厮杀",function(){fight("c_xy","soul",{n:"玄胤残魂",l:EL(LV()),boss:true})}]])}},
 {at:"@*",d:"玄胤已被你压在识海一角，决定它的下场。",h:"任意地点历练时触发。",go:function(){return end()}}],
 fights:{soul:function(q,w){if(w){next("c_xy",3);A.dialog(end())}}}
});
function end(){var q=Q("c_xy");q.st=3;return say("玄胤蜷缩在你识海一角，奄奄一息。",[
 ["吞噬残魂",function(){call("addStat","悟性",3);call("addRep","魔道",15);call("addStat","道心",-3);done("c_xy","你吞噬了玄胤，悟性+3，魔道+15，道心-3。")}],
 ["超度残魂",function(){call("addStat","道心",3);call("addRep","佛门",15);call("addLife",50);done("c_xy","你超度了玄胤，道心+3，佛门+15，寿元+50年。")}]],"残魂玄胤")}

/* ====================================================================== */
/*                     注册 / 钩子 / 好感后果 / 任务日志                     */
/* ====================================================================== */
function npcOpts(npc){return function(){var o=[];if(!A.G())return o;if(dead(npc))o.push(["（"+NN(npc)+"已故，此处只剩旧物与回忆）",function(){},true]);ORDER.forEach(function(id){var d=DEF[id],q=Q(id);if(q.s&&q.s!="active")return;var st=d.stages[q.st];if(!st||!st.go)return;
  var at=atOf(st,q);if(!(at==npc||(q.st==0&&st.alt==npc)))return;if(q.st==0&&!q.s){if(reqOf(st,q))return;o.push(["【奇缘】"+d.title,function(){return st.go(q)}]);return}
  var r=reqOf(st,q);o.push(["【任务】"+d.title+(r?"（"+r+"）":""),function(){return st.go(q)},!!r])});return o}}
function onMonth(){var g=A.G();if(!g)return;var s=S(),y=YR(),m=call("month")||0;if(m%12==6)try{flavorWorld()}catch(e){console.error(e)}
 ORDER.forEach(function(id){var d=DEF[id],q=Q(id);if(q.s!="active")return;var st=d.stages[q.st];if(!st)return;
  if(st.rumor&&!s.ry[id+q.st]){var n=typeof st.rumor[0]=="function"?st.rumor[0](q):st.rumor[0];if(y-q.y>=n){s.ry[id+q.st]=1;log("【传闻】"+st.rumor[1],"mu")}}
  if(st.dl&&st.miss&&!q.b.late&&y-q.y>=st.dl){q.b.late=1;st.miss(q);log("【"+d.title+"】你来迟了——剧情仍可补救，但代价更高。","r")}});
 if(m%12==0){ORDER.forEach(function(id){var q=Q(id);if(q.s=="done"&&q.b.trib&&DEF[id].trib)DEF[id].trib(q)});favorTick()}}
/* 好感后果：负好感者嘲讽或雇人围杀；高好感者年年来访送礼 */
function favorTick(){var npcs=call("npcs")||{};Object.keys(npcs).forEach(function(id){if(dead(id))return;var v=fav(id);
  if(v<=-10&&call("chance",.25)){call("addStat","道心",-1);log("【人情冷暖】"+npcs[id].n+"逢人便说你的不是，传到你耳中，心绪难平。道心-1。","r")}
  if(v<=-15&&R()>=1)S().fl.hunt=id;
  if(v>=60&&call("chance",.3)){var t=T(),k=pick(["h:","o:","c:"])+t;call("addItem",k,1);log("【故人来信】"+npcs[id].n+"托人捎来"+call("itemName",k)+"，信中问你近来可好。","g")}})}
function pick(a){return a[Math.floor(Math.random()*a.length)]}
function onEncounter(){var g=A.G();if(!g)return false;var s=S();
 if(s.fl.hunt){var id=s.fl.hunt;s.fl.hunt=0;if(call("chance",.5)){A.fight({n:NN(id)+"雇来的杀手",l:EL(LV()),elite:true,key:"qm|_|hunt"});return true}}
 var loc=call("loc"),h=locReady(loc);
 if(h.length){s.fl.qpLoc=(s.fl.qpLoc||0)+1;if(s.fl.qpLoc>=2||call("chance",.75)){s.fl.qpLoc=0;return openStage(h[0])}}
 var a=locReady(loc,1);
 if(a.length){s.fl.qpAny=(s.fl.qpAny||0)+1;if(s.fl.qpAny>=3||call("chance",.4)){s.fl.qpAny=0;return openStage(a[0])}}
 return false}
function onArrive(loc){var h=locReady(loc);if(h.length)openStage(h[0])}
/* ---------- 氛围文本（window.FLAVOR，经 api.flavor 读取；缺失时静默） ---------- */
function FLV(){try{var a=f("flavor")?A.flavor.apply(A,arguments):null;return Array.isArray(a)&&a.length?a:null}catch(e){return null}}
function rpick(a){return a[Math.floor(Math.random()*a.length)]}
function fillF(t,o){o=o||{};return String(t).replace(/\{name\}/g,"你").replace(/\{enemy\}/g,o.enemy||"对手").replace(/\{realm\}/g,o.realm||RN[T()]).replace(/\{npc\}/g,o.npc||"一位老人").replace(/\{item\}/g,o.item||"遗物").replace(/\{loc\}/g,o.loc||call("loc")||"此地")}
function flavorKill(e){if(!e)return;var p=FLV("combat","击杀");if(!p)return;if(!(e.b||e.el)&&Math.random()>=.2)return;
 var ln=fillF(rpick(p),{enemy:e.n});if(e.b){var bp=FLV("combat","BOSS登场");if(bp&&Math.random()<.5)ln=fillF(rpick(bp),{enemy:e.n})+" "+ln}log("【战】"+ln,"mu")}
function flavorBreak(lv){var r=Math.min(8,(lv||LV())>>2),major=lv%4==0,p=major?FLV("breakthrough","境界",RN[r]):FLV("breakthrough","成功");if(!p||(!major&&Math.random()>=.5))return;
 var ln=fillF(rpick(p),{realm:RN[r]});if(major&&r>=4){var tj=FLV("breakthrough","天劫");if(tj)ln=fillF(rpick(tj),{realm:RN[r]})+" "+ln}log((major?"【境界·"+RN[r]+"】":"【破境】")+ln,"g")}
function flavorWorld(){var d=FLV("npc_death");if(!d||Math.random()>=.12)return;var o=rpick(d);if(!o||typeof o.farewell!="string")return;var nm=(call("loc")||"城中")+"一位老人";
 log("【人间】"+fillF(o.farewell,{npc:nm})+(typeof o.last_words=="string"?fillF(o.last_words,{npc:nm}):""),"mu")}
function onBreak(lv){try{flavorBreak(lv)}catch(e){console.error(e)}}
function onKill(e){try{flavorKill(e)}catch(x){console.error(x)}var q=Q("c_xy");if(q.s=="active"&&q.st==1){q.k=(q.k||0)+1;if(q.k%10==0)call("addExp",.15);if(q.k>=20){tech("玄胤魂刃");next("c_xy");log("玄胤吸足了杀伐之气，传你《玄胤魂刃》。","g")}}}
function onFight(key,won,enemy){if(!key||key.indexOf("qm|")!=0)return;var p=key.split("|"),id=p[1],tag=p[2];if(id=="_")return;var d=DEF[id];if(!d||!d.fights||!d.fights[tag])return;
 var q=Q(id);d.fights[tag](q,won,enemy);
 if(won&&A.G()&&q.s=="active"){var st=d.stages[q.st];if(st&&st.go){var at=atOf(st,q);if(at=="@"+call("loc")&&!reqOf(st,q))setTimeout(function(){try{if(A.G())openStage(id)}catch(e){}},0)}}}
function list(){var out=[];if(!A||!A.G())return out;ORDER.forEach(function(id){var d=DEF[id],q=Q(id);if(!q.s)return;var st=d.stages[q.st]||{};var r=q.s=="active"?reqOf(st,q):"";
  var desc=q.s=="active"?txt(st.d,q):q.end||"",hint=q.s=="active"?txt(st.h,q)+(r?"（条件："+r+"）":""):"";
  out.push({id:id,n:(d.chain?"【奇遇】":"")+d.title,title:d.title,st:q.s,status:q.s,stage:q.st+"/"+(d.stages.length-1),d:desc+(hint?"　▶ "+hint:""),desc:desc,hint:hint,who:d.who})});
 return out.sort(function(a,b){return(a.st=="active"?0:1)-(b.st=="active"?0:1)})}
function init(api){A=api;
 ARTS.forEach(function(a){if(f("defArtifact"))A.defArtifact(a)});
 TECHS.forEach(function(t){if(f("defTech"))A.defTech(t[0],t[1])});
 var npcSet={};ORDER.forEach(function(id){DEF[id].stages.forEach(function(st){if(typeof st.at=="string"&&st.at[0]!="@")npcSet[st.at]=1;if(st.alt)npcSet[st.alt]=1});["ay","sxc","zdc"].forEach(function(n){npcSet[n]=1})});
 /* 动态 at（函数）可能落在这些 NPC 上 */
 ["zdc","syq","qxw","zzs","wxz"].forEach(function(n){npcSet[n]=1});
 Object.keys(call("npcs")||{}).forEach(function(n){npcSet[n]=1});
 if(f("npcOptions"))Object.keys(npcSet).forEach(function(n){A.npcOptions(n,npcOpts(n))});
 ORDER.forEach(function(id){var st0=DEF[id].stages[0];if(st0.ev&&f("addEvent")){var e=st0.ev;A.addEvent({t:e.t,l:e.l,z:e.z,r:e.r,isQuestIntro:1,if:function(){return !!A.G()&&e.if()},c:[["上前",function(){var n=st0.go(Q(id));if(n){n.title=n.title||DEF[id].title;A.dialog(n)}}],["不予理会",function(){}]]})}});
 if(f("addEncounter"))A.addEncounter(onEncounter)}
window.QuestModule={init:init,onMonth:onMonth,onArrive:onArrive,onKill:onKill,onBreak:onBreak,onFight:onFight,list:list,
 _debug:{DEF:DEF,ORDER:ORDER,Q:Q,S:S,npcOpts:npcOpts,openStage:openStage,locReady:locReady,end:end}};
})();
