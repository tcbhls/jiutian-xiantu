/* ==== js/systems/romance.js ==== */
/* 《九天仙途》情缘模块 romance_module.js —— window.RomanceModule = { init(api), ... }
 * 依赖 QUEST_API（同 quests_module.js）。新增 API 均做特性检测：setDao/hasDao、setAssist、addFormationExp、isDead/markDead、raw。
 * 接入：作为独立 <script> 内联在主脚本与 quests_module.js 之后即可。本模块会在 window.load 时自举（若主游戏未调用
 *   RomanceModule.init），并把自己的 onMonth/onArrive/onKill/onFight/onBreak/list 串接到 QuestModule 的同名钩子上
 *   （主游戏的 QH 只派发给 QuestModule）。若主游戏日后直接派发给 RomanceModule，本模块有防重复调用保护。
 * 存档：全部状态在 G.rs（纯数据），旧存档缺失时自动补默认值。
 * 设计（参考 team/detective/romance.md）：
 *  - 缘分隐藏值决定“这一世最高能走到哪一阶”，努力只决定速度；卡在上限时给一段明确的“此生只能是知己”剧情；
 *    缘分只用初见描写、签文、梦境暗示，从不显示数字。少数“改缘”机会（三生石签/舍命相救）可提升一档；无缘不可改。
 *  - 每人对多道侣的态度（专一/吃醋/大度/好胜）在倾心前的心事剧情里明确透露。
 *  - 吃醋做成事件卡：写明是谁、因何吃醋，进入冷战期，提供陪伴/送礼/坦白/调解两人等明确选项。
 *  - 送礼每人每月最多计 2 次，同一礼物连送效果减半，送出不可退回。
 *  - 成人检查：所有可攻略角色 adult:true 且年龄≥20 才能进入“知己”以上，判定集中在 canStage()，任何路径（含任务结局）都绕不过。
 *    石小锤、岩朵等少年角色不在名册中，永远不可攻略。
 *  - 亲密描写一律点到为止。
 */
(function(){
"use strict";
if(window.RomanceModule&&window.RomanceModule._loaded)return;
var A=null,BAN={sxc:1,yd:1};var STG=["相识","知己","倾心","定情","道侣"];
var YUAN=["初识缘","清浅缘","深厚缘","三生缘"],YCAP=[3,4,4,4];
function f(n){return A&&typeof A[n]=="function"?A[n]:null}
function call(n){var fn=f(n);return fn?fn.apply(A,[].slice.call(arguments,1)):undefined}
function G(){return A&&A.G?A.G():null}
function YR(){return call("year")||0}
function MO(){return call("month")||0}
function R(){return call("realm")||0}
function stat(k){return call("stat",k)||0}
function log(t,c){call("log",t,c||"")}
function has(k){return call("hasItem",k)||0}
function take(k,n){return call("takeItem",k,n||1)!==false}
function anyT(p,minT){for(var t=8;t>=(minT||0);t--)if(has(p+t))return p+t;return null}
function say(t,c,title){return{title:title||"",t:t,c:c||[["继续",function(){}]]}}
function fav(id){var n=call("npc",id);return n?n.f||0:0}
function qsq(id){var s=call("qs");return s&&s.q&&s.q[id]?s.q[id]:null}
function rnd(){return Math.random()}
/* ---------------- 名册 ---------------- */
var CH={
 ycs:{n:"云裳",npc:1,loc:"东海蓬莱",age0:318,span:1300,cult:1,adult:true,stance:"专一",likes:["o","d"],minR:3,
  ageTxt:"三百余岁的元婴剑修",per:"清冷高傲，一诺千金。守岛三百年，从不轻易回头看人。",
  joint:["潮生双剑",{m:7.5,c:120,r:4}]},
 ay:{n:"阿萤",npc:1,loc:"天机城",age0:20,minAge:20,span:200,cult:1,adult:true,stance:"吃醋",likes:["h","d"],minR:2,
  ageTxt:function(){return "双十年华的卜者"},per:"灵动狡黠，看得见因果线，却总看不清自己的。",
  joint:["萤火同心诀",{m:4.8,c:65,r:3}],at:function(){return"ay"}},
 lsn:{n:"柳三娘",npc:1,loc:"青云镇",age0:32,span:85,cult:0,adult:true,stance:"大度",likes:["h","g"],minR:1,
  ageTxt:function(){return ageOf("lsn")+"岁的酒楼掌柜"},per:"泼辣精明、刀子嘴豆腐心，算盘从不出错，看透世情却最怕自己先老。",
  joint:["柳氏连环阵诀",{m:4.2,c:55,r:2}]},
 zfy:{n:"祝绯烟",loc:"血煞魔渊",age0:206,span:700,cult:1,adult:true,stance:"专一",likes:["c","d"],minR:3,tt:"血煞渊圣女",lk:"c",
  ageTxt:"二百余岁的魔道圣女",per:"张扬护短，亦正亦邪。爱憎都烧得极烈。",d:"红衣银面，腰间一串血玉铃，走路从不出声。",
  joint:["血莲同命诀",{m:6.2,c:85,r:3}]},
 qt:{n:"青棠",loc:"万妖山脉",age0:712,span:2400,cult:1,adult:true,stance:"大度",likes:["c","h"],minR:1,tt:"青狐妖仙",lk:"c",
  ageTxt:"七百余岁的青狐妖仙",per:"慵懒随性，嘴馋爱闹。活得太久，早不在乎谁是谁的唯一。",d:"青衣赤足，发间别着一枝棠花，身后偶尔露出一截毛茸茸的尾巴尖。",
  joint:["狐火同游",{m:5,c:70,r:3}]},
 xhy:{n:"萧寒衣",loc:"极北冰原",age0:142,span:500,cult:1,adult:true,stance:"好胜",likes:["o","c"],minR:2,tt:"孤身剑修",lk:"o",
  ageTxt:"一百四十余岁的金丹剑修",per:"骄傲好斗，嘴硬心软。认定的事九头牛也拉不回。",d:"白衣负剑，眉上常结着一层薄霜，看人像在看对手。",
  joint:["双剑合璧·霜天",{m:7,c:110,r:4}]},
 gqh:{n:"顾青禾",loc:"青云宗",age0:94,span:400,cult:1,adult:true,stance:"吃醋",likes:["h","d"],minR:1,tt:"青云宗内门师姐",lk:"h",
  ageTxt:"九十余岁的筑基师姐",per:"温柔周到，规矩极严。照顾所有人，唯独不会照顾自己。",d:"青衫束发，袖口总沾着墨迹，说话前会先替你把茶斟满。",
  joint:["云中同心剑",{m:4.6,c:60,r:2}]}};
var ORDER=Object.keys(CH);
var FIRST=[ /* 初见征兆：按缘分档（0无缘..3缘深） */
 "擦肩而过，心头无波。",
 "你多看了一眼，却说不清为什么。",
 "目光相接的一瞬，你心头微微一动。",
 "似曾相识——仿佛很久很久以前，你们就见过。"];
var LOTS=["下下签：“镜里看花，水中捞月。”","下签：“相逢一笑，各自天涯。”","中平签：“细水长流，缘起于勤。”","上上签：“三生石上旧精魂。”"];
/* ---------------- 状态 ---------------- */
function RS(){var g=G();if(!g)return null;var s=g.rs;if(!s||typeof s!="object")s=g.rs={};
 if(!s.v){s.v=1;s.c={};s.dao=[];s.hm={};s.ml=0;s.fl=0;s.fest=null;s.prev=prevLife();s.ty=0}
 if(!s.c)s.c={};if(!Array.isArray(s.dao))s.dao=[];if(!s.hm)s.hm={};if(s.ml==null)s.ml=0;if(s.fl==null)s.fl=0;
 ORDER.forEach(function(id){if(!s.c[id])s.c[id]=roll(id,s)});ensureOne(s);return s}
function roll(id,s){var b=(stat("机缘")-8)*1.5+((s.prev||{})[id]?18:0),v=Math.max(0,Math.min(100,Math.floor(rnd()*100+b)));
 return{y:v,met:0,qy:0,st:0,h:{},gm:-1,gn:0,lg:"",tm:-1,ly:-1,gone:0,dead:0,cold:-1,sr:0,cap:0,lot:0,rv:0,dz:-1,lx:0,danger:null,qv:{},seen:0,ek:0,yg:""}}
function tier0(c){var v=c.y;return v>=72?3:v>=45?2:v>=18?1:0}
function tier(c){var b=tier0(c);return b==0?0:Math.min(3,b+(c.rv?1:0))}
function isCult(id){var c=C(id);return !!((c&&c.cult)||CH[id].cult)}
function ensureOne(s){if(s.one)return;s.one=1;var best=null;ORDER.forEach(function(id){if(!best||s.c[id].y>s.c[best].y)best=id});if(tier(s.c[best])<2)s.c[best].y=Math.max(s.c[best].y,50)}
function prevLife(){try{return JSON.parse(localStorage.getItem("xxRSprev")||"{}")}catch(e){return{}}}
function savePrev(){var s=RS();if(!s)return;var o={};ORDER.forEach(function(id){var c=s.c[id];if(c.st>=1&&c.st<4)o[id]=1});try{localStorage.setItem("xxRSprev",JSON.stringify(o))}catch(e){}}
function C(id){var s=RS();return s?s.c[id]:null}
/* ---------------- 年龄 / 寿元 / 成人检查 ---------------- */
function ageOf(id){var c=CH[id];return c.age0+YR()+(c.minAge?1:0)}
function spanOf(id){return CH[id].span+(C(id).lx||0)}
function isAdult(id){var c=CH[id];if(!c||BAN[id]||c.adult!==true)return false;return ageOf(id)>=(c.minAge||20)}
function isDead(id){var c=C(id);if(c&&c.dead)return true;return CH[id].npc&&!!call("isDead",id)}
function capOf(id){var c=C(id);return YCAP[tier(c)]}
/* 统一的阶段闸门：任何升阶都必须经过这里 */
function canStage(id,n){var c=C(id),ch=CH[id];if(!c||!ch||BAN[id])return"";if(!isAdult(id))return"";if(isDead(id)||c.gone)return"";
 if(n>capOf(id))return"cap";if(n>=2&&!c.sr)return"stance";if(n>=2&&n>c.st&&YR()-(c.sy==null?-9:c.sy)<1)return"time";if(n>=2&&ch.npc&&fav(id)<30)return"fav";
 if(n==4){if(R()<ch.minR)return"realm";var s=RS();if(ch.stance=="专一"&&s.dao.filter(function(x){return x!=id}).length)return"excl";
  var ex=s.dao.filter(function(x){return x!=id&&CH[x].stance=="专一"});if(ex.length)return"exclo:"+ex[0]}
 return"ok"}
function setStage(id,n){var c=C(id);if(canStage(id,n)!="ok")return false;if(n<=c.st)return true;c.st=n;c.sy=YR();log("【情缘】你与"+CH[id].n+"——"+STG[n]+"。","g");return true}
function mult(id){return[.6,.8,1,1.25][tier(C(id))]}
function addQy(id,n){var c=C(id);if(!c||c.gone||isDead(id))return"";var v=n>0?Math.max(1,Math.round(n*mult(id))):n;
 if(typeof ns=="function"){var s=ns(id);s.f=Math.max(-20,Math.min(200,(s.f||0)+v));c.qy=Math.max(0,Math.min(200,s.f));if(s.f>0&&!c.met)c.met=1;}
 else{c.qy=Math.max(0,Math.min(200,c.qy+v));if(c.qy>0&&!c.met)c.met=1;}
 return v>0?"（好感+"+v+"，当前"+c.qy+"）":v<0?"（好感"+v+"）":""}
/* ---------------- 魅力 / 风流 ---------------- */
function charm(){var s=RS();return Math.floor(stat("道心")/2+stat("机缘")/2)+(s?s.ml:0)}
function fengliu(){var s=RS();return s?s.fl+Math.max(0,s.dao.length-1)*2:0}
/* ---------------- 新角色 NPC 注册与显隐 ---------------- */
var NEWNPC={};
function visible(id){var g=G();if(!g)return false;var s=RS(),c=s.c[id];return c.met>0&&!c.gone&&!c.dead}
function mkNPC(id){var ch=CH[id],o={n:ch.n,loc:ch.loc,tt:ch.tt,d:ch.d,lk:ch.lk,
 hi:function(){return HI[id]()},ch:function(){return CHAT[id]()},tip:function(){return TIP[id]()},op:function(){return[]}};
 /* hid 由当前存档实时计算：读档/换档后无需轮询即正确；hideNPC 写入会被忽略 */
 Object.defineProperty(o,"hid",{get:function(){return visible(id)?0:1},set:function(){},enumerable:true});return o}
function sync(){ORDER.forEach(function(id){if(!CH[id].npc&&f("hideNPC"))call("hideNPC",id,!visible(id))})}
/* ---------------- 对白库 ---------------- */
var HI={zfy:function(){var c=C("zfy");return c.st>=3?"（她摘下银面，笑意藏不住）你来得比我想的慢。":c.st>=1?"又是你。坐吧，血煞渊的茶，你敢喝么？":"……别盯着我看。"},
 qt:function(){var c=C("qt");return c.st>=3?"（尾巴尖扫过你手背）带吃的没有？":"小修士，你身上有灵酒的味道。"},
 xhy:function(){var c=C("xhy");return c.st>=3?"（她别过脸）今日不比剑。……陪我走走。":"拔剑。说完废话再拔也一样。"},
 gqh:function(){var c=C("gqh");return c.st>=3?"（她替你理好衣领）又瘦了。":"师弟来了？先喝口茶，规矩回头再讲。"}};
var CHAT={zfy:function(){return["正道说我们吃人。其实我们只吃仇人。","血煞渊里，示弱的人活不过三天。","你若骗我，我会亲手剜出你的心——别怕，我只是说说。","这串血玉铃，是我娘留下的。"]},
 qt:function(){return["七百年前这片山还是海，你信不信？","人间的桂花糕最好吃，比妖丹好吃。","你们人修活得太急了。","我睡一觉，山下的城就换了三个名字。"]},
 xhy:function(){return["剑不出鞘，就不是剑。","我十岁那年，看人一剑断江，从此就只想做一件事。","你的剑太软。……不过有长进。","北域的雪，能让人清醒。"]},
 gqh:function(){return["宗门规矩三千条，我都背得。","藏经阁的灯油又该添了。","我入门那年，比你还笨手笨脚。","你受伤了别瞒我，我看得出来。"]}};
var TIP={zfy:function(){return"血煞渊近来在找一样东西，和青云宗有关。"},qt:function(){return"万妖山脉深处的妖市，月圆夜才开。"},xhy:function(){return"剑冢里的剑魔，别一个人去。"},gqh:function(){return"晋升内门前，多去执事堂跑跑差事。"}};
/* ---------------- 心事剧情（每人4段，按阶段与条件触发，一世一次） ----------------
 * need: 需要的当前阶段；req(): 额外条件；go(): 返回对话节点。h2 必须透露多道侣态度（c.sr=1）。 */
var HEART={
 ycs:[
  {need:0,go:function(){return say("夜里守岛，云裳忽然问：“蓬莱这么远，你为何总回来？”",[
   ["“为你。”",function(){var c=C("ycs");return say(c.qy<15?"她冷冷看你一眼：“轻浮。”"+addQy("ycs",-3):"她没有回答，只是把剑往你那边挪了半寸。"+addQy("ycs",8))}],
   ["“为蓬莱的月色。”",function(){return say("“月色……”她抬头，难得地笑了一下。"+addQy("ycs",6))}],
   ["“路过。”",function(){return say("“那就快些路过。”"+addQy("ycs",-4))}]])}},
  {need:1,go:function(){C("ycs").sr=1;return say("云裳擦着剑，说起三百年前离岛的师兄：“他说会回来。后来他娶了别人。”她抬眼看你，一字一句：“我这一生只认一人。若你心里还装着旁人，从此便不必再来。”<br><small>（云裳的态度：专一——她不会与人分享道侣。）</small>",[
   ["“我记下了。”",function(){return say("她点点头，把剑归鞘。"+addQy("ycs",6))}]])}},
  {need:2,go:function(){return say("月下，云裳提剑：“陪我练一套剑。不许让。”",[
   ["拔剑相陪",function(){call("fight",{n:"云裳（切磋）",l:Math.max(call("lv")||0,13),spar:true,key:"rm|spar|ycs"})}]])}},
  {need:2,req:function(){return C("ycs").qy>=70},go:function(){return say("潮水退去，礁石上只剩你们两个。云裳把一支白玉簪放在你掌心：“守岛三百年，我不想再一个人守了。你可愿……与我同守这片海？”",[
   ["“愿意。”",function(){setStage("ycs",3);return say("她把头靠在你肩上，海风终于吹乱了她的头发。"+addQy("ycs",8))}],
   ["“我还不能许诺。”",function(){return say("她收回玉簪，背过身去：“那就别让我等太久。”"+addQy("ycs",-12))}]])}}],
 ay:[
  {need:0,go:function(){return say("阿萤双十年华，在卦摊前拦住你：“给你算一卦姻缘，不收钱。”她摇出一支签，看了一眼，飞快塞回签筒，脸红了：“……天机不可泄露。”",[
   ["“让我看看。”",function(){return say("“不给！”她把签筒抱在怀里跑了，跑出几步又回头冲你做鬼脸。"+addQy("ay",6))}],["一笑置之",function(){return say("她撇撇嘴：“没劲。”"+addQy("ay",3))}]])}},
  {need:1,go:function(){C("ay").sr=1;return say("阿萤托着腮：“我看得见因果线，你身上的线可多了，红的也不少。”她戳戳你，“先说好，我小心眼的。你要是跟别人好，我会生气，会躲着你，要你哄很久很久——但哄得好。”<br><small>（阿萤的态度：吃醋——会闹别扭，可以哄回来。）</small>",[
   ["“那我多备点糖。”",function(){return say("她噗嗤笑出声。"+addQy("ay",8))}],["“我不会惹你生气。”",function(){return say("“骗人的线是灰色的。”她眯眼看你，“嗯……这根还挺红。”"+addQy("ay",6))}]])}},
  {need:2,go:function(){return say("阿萤蒙着眼来找你：“我偷偷算了你的命，看见一场劫。”她攥着你的袖子不放，“你别去好不好？”",[
   ["“劫是躲不过的，但我会回来。”",function(){return say("她松开手，替你系上一根红绳：“说好了，回来。”"+addQy("ay",10))}],
   ["“小孩子别瞎算。”",function(){return say("“我早不是小孩子了！”她气得跺脚走了。"+addQy("ay",-10))}]])}},
  {need:2,req:function(){return C("ay").qy>=70},go:function(){return say("青云镇的茶摊收了，阿萤坐在长凳上晃着腿：“我算了一千次，每一次，我的线都缠在你身上。你呢？”",[
   ["握住她的手",function(){setStage("ay",3);return say("她的手很暖。那一夜茶摊的灯一直没熄。"+addQy("ay",10))}],["“再给我些时日。”",function(){return say("“好呀，我等。”她笑着，眼圈却红了。"+addQy("ay",-8))}]])}}],
 lsn:[
  {need:0,go:function(){return say("打烊后，三娘拎来一壶酒：“陪我喝两杯？今儿是我爹的忌日。”",[
   ["陪她喝到天明",function(){call("passMonths",0);return say("她说了很多小时候的事，说到后来趴在桌上睡着了。你替她披上了外衣。"+addQy("lsn",8))}],["小酌一杯就走",function(){return say("“也好，年轻人还有正事。”"+addQy("lsn",3))}]])}},
  {need:1,go:function(){C("lsn").sr=1;return say("三娘擦着酒杯，半开玩笑：“你这样的人，往后身边少不了红颜。我不图名分，也不跟人争——只盼你记得醉仙楼还有个人在等。”<br><small>（柳三娘的态度：大度——能接受你另有道侣。）</small>",[
   ["“我会常回来。”",function(){return say("她笑着摇头，把最好的那坛酒推给你。"+addQy("lsn",6))}]])}},
  {need:2,go:function(){var hk=anyT("d:回春:",0);return say("雨夜，三娘病倒了。凡人的身子，经不起一场风寒。",[
   ["喂她回春丹"+(hk?"":"（需回春丹）"),function(){take(hk);return say("她烧退了，醒来看见你守在床边，愣了好久。"+addQy("lsn",12))},!hk],
   ["守着她熬过这一夜",function(){call("passMonths",1);return say("一夜无话，天亮时她握着你的手说：“我老了，你还年轻。”"+addQy("lsn",8))}]])}},
  {need:2,req:function(){return C("lsn").qy>=70},go:function(){return say("三娘望着铜镜里的白发：“再过几十年，我就是个老太婆了。你却还是这副模样。”",[
   ["“那我便让你也修行。”（献破境丹，助她筑基）",function(){var k=anyT("d:破境:",0);if(!k)return say("你翻遍储物袋，没有破境丹。");take(k);if(!C("lsn").cult){C("lsn").lx+=120;C("lsn").cult=1}setStage("lsn",3);return say("你以灵力为她引气入体。三月后，她鬓边的白发竟慢慢转黑。“这下……你甩不掉我了。”"+addQy("lsn",10))},!anyT("d:破境:",0)],
   ["“老了我也陪着。”",function(){setStage("lsn",3);return say("她把脸埋在你肩上，笑出了眼泪。"+addQy("lsn",10))}]])}}],
 zfy:[
  {need:0,go:function(){return say("祝绯烟押着一个五花大绑的正道探子：“杀了他，我就信你不是青云宗派来的。”",[
   ["“我不杀无辜。”",function(){call("addStat","道心",1);return say("她盯着你看了很久，割断了探子的绳子：“滚。”又对你说：“有意思，正道里还有不说谎的。”"+addQy("zfy",6))}],
   ["一剑了结",function(){call("addStat","道心",-2);call("addRep","魔道",8);return say("她笑了：“干脆。”道心-2。"+addQy("zfy",10))}]])}},
  {need:1,go:function(){C("zfy").sr=1;return say("祝绯烟把玩着血玉铃：“我娘是被正道负心人害死的。所以我的人，只能是我一个人的。你若敢三心二意——”铃声一响，桌角化成了齑粉。<br><small>（祝绯烟的态度：专一——容不下第二个人，会逼你二选一。）</small>",[
   ["“我明白。”",function(){return say("“明白就好。”她又笑得像什么都没发生过。"+addQy("zfy",6))}]])}},
  {need:2,go:function(){return say("血煞渊内乱，有人在祝绯烟的茶里下了蚀骨散。传音玉符里只有两个字：“救我。”",[
   ["杀入血煞渊",function(){call("fight",{n:"叛乱护法",l:Math.max(call("lv")||0,12),elite:true,key:"rm|rescue|zfy"})}]])}},
  {need:2,req:function(){return C("zfy").qy>=70},go:function(){return say("祝绯烟第一次在你面前摘下银面：“我想离开血煞渊。你……可愿与我同行？”",[
   ["“我带你走。”（正道声望-15）",function(){call("addRep","正道",-15);setStage("zfy",3);return say("她把血玉铃系在你腰上：“从今往后，它替我护着你。”"+addQy("zfy",10))}],
   ["“弃了魔功，随我入正道。”（需道心≥20）",function(){setStage("zfy",3);call("addRep","魔道",-10);return say("她沉默良久，散去了一身魔功。“为你，值得。”"+addQy("zfy",12))},stat("道心")<20]])}}],
 qt:[
  {need:0,go:function(){return say("满月夜，青棠蹲在树杈上啃你的灵果：“人修，你说月亮上有没有狐狸？”",[
   ["“有，就在我眼前。”",function(){return say("她笑得差点从树上掉下来。"+addQy("qt",8))}],["“下来，那是我的果子。”",function(){return say("她把果核砸在你头上，溜了。"+addQy("qt",3))}]])}},
  {need:1,go:function(){C("qt").sr=1;return say("青棠躺在草地上数星星：“我活了七百年，见过的痴情人比星星还多。你喜欢谁就去喜欢，别把我当成要拴住的那种——我只要你回来时给我带桂花糕。”<br><small>（青棠的态度：大度——完全不在意你另有道侣。）</small>",[
   ["“一言为定。”",function(){return say("她用尾巴尖勾了勾你的小指。"+addQy("qt",6))}]])}},
  {need:2,go:function(){return say("青棠的千年雷劫提前来了。她缩在山洞里发抖：“我……我好像渡不过去。”",[
   {fz:"jg",l:"布九宫渡劫阵替她挡劫",f:function(){return say("九宫阵吞下了雷劫。她扑进你怀里，尾巴多了一条。"+addQy("qt",15))}},
   {fz:"sx",l:"布四象护身阵护住山洞",f:function(){call("hurt",.3);return say("你替她扛下余雷，伤得不轻。她守了你三个月。"+addQy("qt",12))}},
   ["以身相护",function(){call("hurt",.55);return say("你被劈得焦黑。她哭着骂你傻。"+addQy("qt",10))}]])}},
  {need:2,req:function(){return C("qt").qy>=70},go:function(){return say("妖市灯火里，青棠戴着狐狸面具：“人妖殊途，他们都这么说。你怕不怕？”",[
   ["“我只怕你不肯。”",function(){setStage("qt",3);call("addRep","妖族",10);return say("她摘下面具，踮脚在你耳边说了句什么，灯火恰好暗了下去。"+addQy("qt",10))}],["“容我想想。”",function(){return say("“想吧，我有的是时间。”她打了个哈欠。"+addQy("qt",-5))}]])}}],
 xhy:[
  {need:0,go:function(){return say("萧寒衣又拦住了你：“上次是你运气好。再来！”",[
   ["拔剑",function(){call("fight",{n:"萧寒衣（比剑）",l:Math.max(call("lv")||0,9),spar:true,key:"rm|spar|xhy"})}]])}},
  {need:1,go:function(){C("xhy").sr=1;return say("萧寒衣坐在雪地里擦剑：“我这人，什么都要争第一。若你身边还有别人，我会去找她比一场——赢了，我也不会走；输了，我更不会走。”<br><small>（萧寒衣的态度：好胜——会找情敌比剑斗法。）</small>",[
   ["“那她们可要辛苦了。”",function(){return say("她哼了一声，嘴角却翘起来。"+addQy("xhy",6))}]])}},
  {need:2,go:function(){return say("剑冢深处，萧寒衣的剑心出现裂痕，心魔化作她最怕的样子——一个永远赢不了的自己。",[
   ["“输一次又如何？我陪你从头练。”（道心≥15）",function(){return say("她的剑心重新合拢，剑鸣清越。"+addQy("xhy",15))},stat("道心")<15],
   ["替她斩了心魔",function(){call("hurt",.3);return say("你替她挡下心魔一剑。她第一次低下头：“……多谢。”"+addQy("xhy",10))}]])}},
  {need:2,req:function(){return C("xhy").qy>=70},go:function(){return say("冰原上，萧寒衣横剑：“最后一场。你若赢我三剑——我便跟你走。”",[
   ["全力出剑",function(){call("fight",{n:"萧寒衣（定情之剑）",l:Math.max(call("lv")||0,12),spar:true,key:"rm|vow|xhy"})}]])}}],
 gqh:[
  {need:0,go:function(){return say("藏经阁里，顾青禾替你把抄错的经文一页页改好：“下次不懂就问我，别硬撑。”",[
   ["“多谢师姐。”",function(){return say("她笑着把一盏热茶推到你手边。"+addQy("gqh",6))}],["“我自己能行。”",function(){return say("“嗯，那你行。”她把红笔收了起来。"+addQy("gqh",2))}]])}},
  {need:1,go:function(){C("gqh").sr=1;return say("顾青禾低头搅着茶：“我这人没出息，见不得你对别人好。我不会说什么，就是……会难受好些日子。你要是知道，就来哄哄我。”<br><small>（顾青禾的态度：吃醋——会闹别扭，可以哄回来。）</small>",[
   ["“我记住了，师姐。”",function(){return say("她耳根红了。"+addQy("gqh",8))}]])}},
  {need:2,go:function(){return say("顾青禾卡在筑基圆满整整十年，再冲关只怕伤了根基。",[
   {fz:"jl",l:"布聚灵阵为她护关",f:function(){if(!C("gqh").jd){C("gqh").jd=1;C("gqh").lx+=100}call("addFormationExp","jl",4);return say("聚灵阵中灵气如潮，她一举结丹，睁眼第一句是：“谢谢你。”"+addQy("gqh",15))}},
   ["陪她闭关护法",function(){call("passMonths",3);return say("她冲关未成，却说：“有你在门外，我不怕。”"+addQy("gqh",8))}]])}},
  {need:2,req:function(){return C("gqh").qy>=70},go:function(){return say("上元灯会，顾青禾提着一盏莲花灯：“宗门规矩三千条，没有一条说不能喜欢你。”",[
   ["接过她的灯",function(){setStage("gqh",3);return say("那盏灯你们一起放进了河里。"+addQy("gqh",10))}],["“宗门规矩……”",function(){return say("她愣住，随即笑着把灯放进河里：“是我想多了。”"+addQy("gqh",-12))}]])}}]};
/* 阵法选项（心事里用 {fz,l,f} 表示） */
var FQ={jl:[4,0,"聚灵阵"],sx:[4,1,"四象护身阵"],kl:[4,2,"困龙阵"],jg:[9,4,"九宫渡劫阵"],mz:[3,0,"迷踪阵"],gj:[5,2,"庚金杀阵"]};
function zHave(id){if(!call("knowsFormation",id))return-1;var z=FQ[id],t0=Math.min(8,Math.max(z[1],R()-1));for(var t=t0;t<9;t++)if(has("q:"+t)>=z[0])return t;return-1}
function fixChoices(n){if(!n||!n.c)return n;n.c=n.c.map(function(x){if(Array.isArray(x))return x;var z=FQ[x.fz],ok=zHave(x.fz)>=0;
 return[x.l+"（"+z[2]+"·阵旗×"+z[0]+(ok?"":"，未备")+"）",function(){var t=zHave(x.fz);if(t<0)return say("阵旗不足。");take("q:"+t,z[0]);call("addFormationExp",x.fz,4);return x.f()},!ok]});return n}
/* 心事触发：叙话时概率触发；一世一次 */
function heartReady(id){var c=C(id),hs=HEART[id];if(c.cold>MO())return-1;for(var i=0;i<hs.length;i++){if(c.h[i])continue;var h=hs[i];if(c.st!=h.need)continue;if(h.req&&!h.req())continue;
 if(i==3&&canStage(id,3)!="ok")continue;return i}return-1}
function runHeart(id,i){var c=C(id);c.h[i]=1;var n=fixChoices(HEART[id][i].go());n.title=n.title||CH[id].n;return n}
/* ---------------- 主交互 ---------------- */
function curLoc(){return call("loc")}
function talk(id){var c=C(id),ch=CH[id],s=RS(),m=MO();if(c.cold>m&&c.met)return say(ch.n+"淡淡应了一声，便不再看你。（冷战中，叙话无益）");if(c.tm==m)return say(ch.n+"笑道：“这个月已经说了好多话啦。”");c.tm=m;
 var first=!c.met;c.met++;c.ly=YR();if(first)return say("<small>"+(typeof ch.ageTxt=="function"?ch.ageTxt():ch.ageTxt)+"。"+ch.per+"</small><br>"+firstLine(id)+addQy(id,3));
 if(c.st==0&&c.qy>=20&&c.met>=3&&canStage(id,1)=="ok"){setStage(id,1);return say(ch.n+"与你相识已久，言谈间少了客套，多了几分默契。你们成了知己。")}
 var cs=canStage(id,c.st+1);if(cs=="cap"&&c.st>=1&&c.qy>=[0,45,70,85][c.st]-5&&!c.cap)return capScene(id);
 var hi=heartReady(id);if(hi>=0&&rnd()<.6)return runHeart(id,hi);
 if(c.st==1&&c.qy>=45&&canStage(id,2)=="ok"){setStage(id,2);return say(ch.n+"看你的眼神变了。她自己大概还没察觉——你们之间，已是倾心。"+addQy(id,2))}
 var talkTxt = (window.JT_FEM_MIND && window.JT_FEM_MIND.getRomanceTalk)
   ? window.JT_FEM_MIND.getRomanceTalk(id, c.st, c.qy)
   : pick((c.st >= 2 && RF("daily", PER[id])) ? [rl(id, ["daily", PER[id]], "")] : ["你们聊起近来的见闻，不知不觉天色已晚。"]);
 return say(talkTxt + addQy(id, 1 + Math.floor(rnd() * 3)))}
function pick(a){return a[Math.floor(rnd()*a.length)]}
/* ---------------- 感情线文本池 window.ROMANCE_FLAVOR（缺键时回退内置文本） ---------------- */
var PER={ycs:"清冷",ay:"活泼",lsn:"温柔",zfy:"妖媚",qt:"活泼",xhy:"高傲",gqh:"温柔"};
function RF(){var o=window.ROMANCE_FLAVOR;for(var i=0;i<arguments.length;i++){if(!o||typeof o!="object")return null;o=o[arguments[i]]}
 if(!Array.isArray(o))return null;o=o.filter(function(x){return typeof x=="string"&&x});return o.length?o:null}
function fillT(t,id,item){return String(t).replace(/\{name\}/g,"你").replace(/\{partner\}/g,CH[id]?CH[id].n:"她").replace(/\{item\}/g,item||"那件东西")}
function rl(id,path,fb,item){var a=RF.apply(null,path);return a?fillT(pick(a),id,item):fb}
function firstLine(id){var c=C(id);return rl(id,["first_meet",PER[id],tier(c)>=2?"有缘":"无缘"],FIRST[tier(c)])}
function capScene(id){var c=C(id),ch=CH[id];c.cap=1;var t=tier(c);
 if(c.st>=3)return say(ch.n+"把那支定情信物收在心口，却始终没有点头结为道侣：“能这样陪着你，已经很好了。”你们都明白，这一世的缘分，只走到这里。<br><small>（缘分所限：此生止于定情。三生石或舍命相救或可改缘。）</small>",[["“我懂。”",function(){if(CH[id].npc)call("setAssist",id,1);call("addStat","道心",1);return say("她依旧会在你遇险时出现。道心+1。")}]]);
 return say(t==0?ch.n+"替你斟了一杯酒，望着远处：“人这一生，能遇上说得来的人不多。你我便做一辈子的知己吧。”你听懂了她的意思——此生只能是知己。":
  ch.n+"沉默了很久，轻轻抽回了手：“有些缘分，大概只够走到这里。”你们都明白，这一世，只能是知己了。<br><small>（缘分所限。传说三生石前求得上上签，或舍命相救，可以改缘。）</small>",
  [["“知己也好。”",function(){call("addStat","道心",1);c.qy=Math.min(c.qy,55);if(CH[id].npc)call("setAssist",id,1);return say("从那以后，"+ch.n+"每逢你遇险，总会及时出现。（知己：战斗中可能出手相助）道心+1。")}],
   t==0?["“那便义结金兰。”",function(){call("addStat","机缘",1);return say("你们对着明月拜了三拜。机缘+1。")}]:["“我不认命。”",function(){c.defy=1;return say("她笑了：“那你去问问三生石。”")}]])}
var DK=["回春","培元","聚灵","破境","淬体","凝神","悟道","延寿","清心"];
function bestItem(p,minT){for(var t=8;t>=(minT||0);t--){var ks=p=="d"?DK.map(function(x){return"d:"+x+":"+t}):[p+":"+t];for(var j=0;j<ks.length;j++)if(has(ks[j]))return ks[j]}return null}
function giftVal(id,k,p){var c=C(id),ch=CH[id],t=+k.split(":").pop(),lk=ch.likes.indexOf(p)>=0,v=lk?6+Math.ceil(t*1.5):3+Math.floor(t/2);if(t<R()-2)v=Math.max(2,Math.floor(v/2));
 if(c.gky!=YR()){c.gky=YR();c.gk={}}var n=c.gk[k]||0;return Math.max(2,Math.round(v/(1+n*0.5)))}
function gift(id){var c=C(id),ch=CH[id],m=MO();if(c.gm!=m){c.gm=m;c.gn=0}if(c.cold>m)return say(ch.n+"别过脸去，没接你的东西。（冷战中）");
 if(c.gn>=2)return say(ch.n+"摆摆手：“这个月送得够多了，留着自己用吧。”");
 var opts=[];["h","o","c","d"].forEach(function(p){var k=bestItem(p,0);
  if(k)opts.push(["赠"+call("itemName",k)+(ch.likes.indexOf(p)>=0&&c.seen?"（她喜欢）":""),function(){var lk=ch.likes.indexOf(p)>=0,v=giftVal(id,k,p),nm=call("itemName",k);
   if(k.indexOf("d:延寿")==0&&(c.ys||0)>=2)return say(ch.n+"把延寿丹推了回来：“已经服过两颗了，再多也无益。”（每人最多两颗）");
   take(k);c.gn++;c.gk[k]=(c.gk[k]||0)+1;c.lg=k;
   /* 年礼原样退回：道侣识别去年所赠旧物，仍给予至少 2 点礼轻情意并清空记录 */
   if(c.yg&&c.yg===k){c.yg="";return say(ch.n+"看着手里的"+nm+"，神色微动：“这不是我从前留给你的年礼么？倒也算你有心。”"+addQy(id,2))}
   if(lk)c.seen=1;
   if(k.indexOf("d:延寿")==0){c.ys=(c.ys||0)+1;c.lx+=40;return say(ch.n+"捧着延寿丹，眼眶红了：“你连这个都替我想到了。”（她的寿元延长了四十年；每人最多两颗）"+addQy(id,v+2))}
   var t=+k.split(":").pop();if(lk)c.gi=nm;
   var qyRes=addQy(id,v);
   var gBody=(window.JT_FEM_MIND&&window.JT_FEM_MIND.reactGift)
     ? window.JT_FEM_MIND.reactGift(id,nm,lk,false,qyRes)
     : (rl(id,["gift_reactions",PER[id],lk?"喜欢":t<R()-2?"讨厌":"一般"],ch.n+(lk?"眼睛一亮，小心收好了"+nm+"。":"收下了"+nm+"。"),nm)+qyRes);
   return say(gBody)}])});
 if(!opts.length){var cg=Math.floor(30*Math.pow(1.9,Math.min(8,R())));opts.push(["赠灵石"+cg+"（聊表心意）",function(){var g=G();if(!g||g.g<cg)return say("灵石不足。");g.g-=cg;c.gn++;var qyRes=addQy(id,ch.likes.indexOf("g")>=0?6:3);var gBody=(window.JT_FEM_MIND&&window.JT_FEM_MIND.reactGift)?window.JT_FEM_MIND.reactGift(id,cg+"灵石",ch.likes.indexOf("g")>=0,true,qyRes):(ch.n+"收下了你递来的灵石，朝你温柔一笑。"+qyRes);return say(gBody)}]);}
 opts.push(["算了",function(){}]);return say("送"+ch.n+"些什么？<small>（喜好线索："+likeHint(id)+"；任意礼物皆有好感回馈，投其所好更佳）</small>",opts)}
function likeHint(id){var m={h:"她总念叨灵草的香气",o:"她常摩挲剑上的缺口，惦记好矿",c:"她对妖丹格外留意",d:"她夸过谁的丹药炼得好",g:"她算账时眉开眼笑"};return CH[id].likes.map(function(x){return m[x]}).join("；")}
function lundao(id){var c=C(id);if(c.dz==YR())return say("今年已与她论过道了。");c.dz=YR();call("passMonths",1);call("addExp",.1);var qyRes=addQy(id,5);var ldBody=(window.JT_FEM_MIND&&window.JT_FEM_MIND.reactSocial)?window.JT_FEM_MIND.reactSocial(id,"lundao"):("你与"+CH[id].n+"论道一月，各有所悟。修为小进。");return say(ldBody+qyRes)}
function adventure(id){var c=C(id);if(c.dv==YR())return say("今年已同游过了。");c.dv=YR();call("fight",{n:pick(["拦路妖王","劫道魔修","古洞守卫"]),l:(call("lv")||0)+1,elite:true,m:.9,key:"rm|adv|"+id})}
function daoWhy(id,r){var ch=CH[id];return r=="realm"?"需"+["炼气","筑基","金丹","元婴","化神"][ch.minR]+"期":r=="cap"?"缘分未至":r=="time"?"定情未满一年":r=="fav"?"好感不足30":r=="stance"?"尚未知她心意":r==""?"此时不能":""}
function proposeDao(id){var c=C(id),ch=CH[id],r=canStage(id,4),s=RS();
 if(r=="excl")return say(ch.n+"看着你：“你身边已经有人了。我说过，我只认一人。”",[["“为你斩断旧缘。”（其余道侣将离你而去）",function(){s.dao.slice().forEach(function(x){if(x!=id)leave(x,"你为"+ch.n+"斩断了与她的缘分。")});return doDao(id)}],["沉默",function(){}]]);
 if(r.indexOf("exclo:")==0){var o=r.slice(6);return say(CH[o].n+"说过，她只认一人。若你与"+ch.n+"结为道侣，"+CH[o].n+"必会离开。",[["“我意已决。”",function(){leave(o,"你另结道侣。");return doDao(id)}],["再想想",function(){}]])}
 if(r!="ok")return say("时机未到。");return doDao(id)}
function doDao(id){var s=RS(),ch=CH[id],c=C(id);if(!setStage(id,4))return say("时机未到。");if(s.dao.indexOf(id)<0)s.dao.push(id);s.fl++;
 if(f("setDao")&&!(f("hasDao")&&call("hasDao")))call("setDao",ch.n);
 if(f("setAssist"))call("setAssist",id,1);if(f("learnTech"))A.learnTech(ch.joint[0]);if(id=="lsn")call("addFormationExp","jl",20);
 jealousOnNew(id);return say("没有宾客，没有排场。你与"+ch.n+"在灯下对坐，相视而笑，一夜无话。<br>从此，你们结为道侣。（同修增益、并肩作战，并领悟合修功法《"+ch.joint[0]+"》）")}
function leave(id,why){var c=C(id),s=RS();c.gone=1;c.st=Math.min(c.st,1);s.dao=s.dao.filter(function(x){return x!=id});c.gy=YR();if(f("setAssist"))call("setAssist",id,0);if(!s.dao.length)call("clearDao",CH[id].n+"离你而去");
 log("【诀别信】"+CH[id].n+"走了，只留下一封信："+rl(id,["farewell_letter",PER[id]],pick(["“愿你此生无憾。勿念。”","“我不怪你，只怪缘分。”","“若有来世，换你等我。”"]),giv(id))+"（"+why+"）","r");sync()}
/* ---------------- 吃醋 / 冷战 / 调解 ---------------- */
function jq(){var s=RS();if(!Array.isArray(s.jq))s.jq=[];return s.jq}/* 待显示的事件卡，存于 G.rs.jq */
function hmKey(a,b){return a<b?a+"|"+b:b+"|"+a}
function hm(a,b){var s=RS(),k=hmKey(a,b);if(s.hm[k]==null)s.hm[k]=50;return s.hm[k]}
function addHm(a,b,n){var s=RS();s.hm[hmKey(a,b)]=Math.max(0,Math.min(100,hm(a,b)+n))}
function jealousOnNew(nw){var s=RS();s.dao.forEach(function(p){if(p==nw)return;var st=CH[p].stance;
 if(st=="大度"){log("【情缘】"+CH[p].n+"听说你与"+CH[nw].n+"结为道侣，笑着托人捎来一句：“替我问她好。”","mu");addHm(p,nw,10)}
 else jq().push({p:p,o:nw,why:"你与"+CH[nw].n+"结为道侣"})})}
function jealousCard(j){var p=j.p,o=j.o,ch=CH[p],c=C(p),st=ch?ch.stance:"";if(!ch||!CH[o]||o==p)return null;
 if(st=="专一")return say("【醋海生波·"+ch.n+"】<br>"+ch.n+"得知"+j.why+"。"+jline(p)+"<br>她只说了一句：“我说过，我只认一人。是我，还是她？”",[
  ["“是你。”（"+CH[o].n+"将离开）",function(){leave(o,"你选择了"+ch.n+"。");return say(ch.n+"握住你的手，什么也没说。"+addQy(p,5))}],
  /* 专一型道侣提高挽留门槛（道心≥30 且魅力≥30），全生最多挽留 2 次 */
  ["“我放不下任何一个。”（道心≥30 且魅力≥30 才能挽留，限2次）",function(){if((c.ek||0)<2&&stat("道心")>=30&&charm()>=30){c.ek=(c.ek||0)+1;c.cold=MO()+6;return say(ch.n+"沉默良久：“……我再信你"+(c.ek==1?"一次":"最后一次")+"。”（冷战六个月 · 已挽留"+c.ek+"/2次）")}leave(p,(c.ek||0)>=2?"事不过三，她终究心寒离去。":"她不愿与人分享。");return say("她转身离去，再没回头。")}],
  ["“是我负你。”放她走",function(){leave(p,"你放她离去。");call("addStat","道心",1);return say("她走前替你理了理衣襟。道心+1。")}]]);
 if(st=="吃醋"){if(!j.re)c.cold=MO()+3;return repairCard(p,o,"【醋海生波·"+ch.n+"】<br>"+ch.n+"因"+j.why+"闹起了别扭，三个月不理你。")}
 if(st=="好胜")return say("【醋海生波·"+ch.n+"】<br>"+ch.n+"听说"+j.why+"，提剑就要去找"+CH[o].n+"比一场。",[
  ["由她们比",function(){var w=rnd()<.5;addHm(p,o,w?15:-5);return say(w?"两人打了个平手，各自挂彩，反倒惺惺相惜。":"比完之后谁也不理谁。")}],
  ["“要比，先跟我比。”",function(){call("fight",{n:ch.n+"（醋意大发）",l:call("lv")||0,spar:true,key:"rm|jspar|"+p})}],
  ["调解（魅力≥20）",function(){if(charm()<20)return say("没人听你的。"+addQy(p,-3));addHm(p,o,20);return say("你好说歹说，两人约定改日以茶代剑。"+addQy(p,2))}]]);
 return null}
function giv(id){var c=C(id);return c&&c.gi||"你送的那件东西"}
function jline(p){var a=RF("jealousy",PER[p]);return a?"<br>"+fillT(pick(a),p,giv(p)):""}
function repairCard(p,o,head){head+=jline(p);var ch=CH[p],c=C(p),minT=Math.max(0,R()-2);if(o==p||!CH[o]||RS().dao.indexOf(o)<0)o=null;
 var lk=null;ch.likes.forEach(function(x){if(!lk&&x!="g")lk=bestItem(x,minT)});
 var cs=[["陪她一个月",function(){if(call("passMonths",1))return;c.cold=-1;return say("你什么也没做，就陪着她。月底她终于开口：“……饿了。”"+addQy(p,3))}],
  ["送她最爱的礼（"+["一","二","三","四","五","六","七","八","九"][minT]+"阶以上）"+(lk?"：":"")+(lk?call("itemName",lk):"（没有合适的礼物）"),function(){take(lk);c.cold=-1;return say(ch.n+"嘴上说“谁稀罕”，却把"+call("itemName",lk)+"收进了袖子。")},!lk],
  ["坦白心意（道心≥18）",function(){if(stat("道心")<18)return say("你支支吾吾，她更生气了。"+addQy(p,-5));c.cold=-1;return say("你把心里话都说了。她哭了一场，然后说：“下次早点告诉我。”"+addQy(p,4))}]];
 if(o)cs.push(["调解她与"+CH[o].n+"（魅力≥20）",function(){if(charm()<20){addHm(p,o,-10);return say("两人谁也不服谁，你夹在中间左右为难。")}addHm(p,o,25);c.cold=-1;return say("你请两人同席。几杯酒下肚，"+ch.n+"和"+CH[o].n+"竟聊起了你的糗事。")}]);
 cs.push(["改日再说",function(){}]);
 return say(head+"<small>（冷战期内送礼与叙话无效、无法约会；可选择以下方式修复）</small>",cs)}
function jealousTick(){var s=RS();if(s.dao.length<2)return;
 /* 曾挽留过的专一型道侣：此后每年有 35% 概率旧事重提追问 */
 var excl=s.dao.filter(function(x){return CH[x].stance=="专一"&&(C(x).ek||0)>0&&C(x).cold<MO()});
 for(var i=0;i<excl.length;i++){if(rnd()<.35){var a_=excl[i],o_=pick(s.dao.filter(function(x){return x!=a_}));jq().push({p:a_,o:o_,why:"旧事重提，她仍介怀你与"+CH[o_].n+"之事"});return}}
 var n=s.dao.length,p=Math.min(.6,.08*(n-1)*(1+fengliu()/6));if(rnd()>=p)return;
 var cand=s.dao.filter(function(x){return CH[x].stance!="大度"&&C(x).cold<MO()});if(!cand.length)return;var a=pick(cand),o=pick(s.dao.filter(function(x){return x!=a}));
 if(hm(a,o)>=80){log("【情缘】"+CH[a].n+"与"+CH[o].n+"如今以姐妹相称，结伴去坊市买了一堆东西，账记在你头上。","g");return}
 jq().push({p:a,o:o,why:pick(["节庆那日你陪了"+CH[o].n,"你随身带着"+CH[o].n+"送的物件","你闭关出来先去见了"+CH[o].n])})}
/* ---------------- 节庆约会 ---------------- */
var FEST=[[0,"上元灯会"],[6,"七夕"],[7,"中秋"],[8,"重阳"],[11,"除夕"]];
function festNow(){var s=RS(),m=MO()%12;var f0=FEST.filter(function(x){return x[0]==m})[0];if(f0&&(!s.fest||s.fest.m!=MO())){s.fest={n:f0[1],m:MO(),inv:null};log("【节令】"+f0[1]+"将至。"+(ORDER.some(function(x){var cc=s.c[x];return cc&&cc.st>=1&&!cc.dead&&!cc.gone})?"可邀心上人同游（三个月内）。":"城里已有了过节的气氛。")+"","mu")}
 return s.fest&&MO()-s.fest.m<=3?s.fest:null}
function invite(id){var s=RS(),fe=festNow(),c=C(id);if(!fe)return say("近来没有节庆。");if(fe.inv)return say("今年的"+fe.n+"你已约了"+CH[fe.inv].n+"。");fe.inv=id;
 s.dao.forEach(function(x){if(x!=id&&CH[x].stance!="大度"&&rnd()<.35)jq().push({p:x,o:id,why:fe.n+"那日你陪了"+CH[id].n})});
 return say(rl(id,["festivals",fe.n],pick({"上元灯会":["满城花灯，你们挤在人群里猜灯谜，她猜中了最难的一个，得意了一整晚。"],"七夕":["鹊桥下，你们并肩看星，谁也没说话，衣袖却碰在了一起。"],"中秋":["月下分一块月饼，她把有蛋黄的那半推给了你。"],"重阳":["你们登高望远，她把一枝茱萸别在你衣襟上。"],"除夕":["守岁到天明，炉火一直没断。"]}[fe.n]||["你们一同过了这个节。"]))+addQy(id,10),null,fe.n+"·"+CH[id].n)}
/* ---------------- 遇险救援 ---------------- */
var DLOC={ycs:"幽冥海",ay:"天机城",lsn:"青云镇",zfy:"血煞魔渊",qt:"万妖山脉",xhy:"剑冢",gqh:"青云宗"};
function dangerTick(){var s=RS();ORDER.forEach(function(id){var c=s.c[id];if(c.st<2||c.gone||isDead(id))return;
 if(c.danger){if(YR()-c.danger.y>=2){c.danger=null;addQy(id,-15);log("【情缘】你没能赶去救"+CH[id].n+"。她自己逃了出来，伤得很重，见了你只淡淡说了句“你来晚了”。","r")}return}
 if(rnd()<.06){c.danger={loc:DLOC[id],y:YR()};log("【传音】"+CH[id].n+"的传音玉符碎了——她在"+DLOC[id]+"遇险！（两年内赶去，在当地历练可救她）","r")}})}
function dangerAt(loc){var s=RS();for(var i=0;i<ORDER.length;i++){var id=ORDER[i],c=s.c[id];if(c.danger&&c.danger.loc==loc)return id}return null}
/* ---------------- 寿元 ---------------- */
function ageTick(){var s=RS();ORDER.forEach(function(id){var c=s.c[id];if(c.dead||c.gone||(!c.met&&!CH[id].npc))return;var a=ageOf(id),sp=spanOf(id);
 if(!isCult(id)&&a==sp-15&&c.met)log("【情缘】"+CH[id].n+"鬓边添了白发。凡人寿短，你若不设法为她延寿，她终会老去。","mu");
 if(a>=sp){var wasDao=s.dao.indexOf(id)>=0;c.dead=1;s.dao=s.dao.filter(function(x){return x!=id});if(wasDao&&!s.dao.length)call("clearDao",CH[id].n+"寿尽");if(CH[id].npc)call("markDead",id);log("【噩耗】"+CH[id].n+"寿元已尽，"+(c.st>=3?"临终前握着你送的东西，说“这一生很好”。":"安然离世。"),"r");sync()}})}
/* ---------------- 选项注册 ---------------- */
function opts(id){return function(){var g=G();if(!g)return[];var ch=CH[id],at=ch.at?ch.at():id;var o=[];var s=RS(),c=s.c[id];
 if(!isAdult(id)||c.gone||isDead(id))return[];
 var tag="【情】";o.push([tag+"与"+ch.n+"叙话",function(){return talk(id)}]);
 if(!c.met)return o;
 o.push([tag+"赠她情物",function(){return gift(id)}]);
 if(c.st>=1){o.push([tag+"与她论道（一年一次）",function(){return lundao(id)},c.dz==YR()]);o.push([tag+"邀她同游历练（一年一次）",function(){return adventure(id)},c.dv==YR()])}
 var fe=festNow();if(fe&&c.st>=1)o.push([tag+"邀她共赴"+fe.n,function(){return invite(id)},!!fe.inv||c.cold>MO()]);
 if(c.st==3){var r=canStage(id,4),why=daoWhy(id,r);o.push([tag+"与"+ch.n+"结为道侣"+(why?"（"+why+"）":""),function(){return proposeDao(id)},!!why])}
 if(c.cold>MO())o.push([tag+"哄她（冷战中）",function(){return repairCard(id,RS().dao.filter(function(x){return x!=id})[0]||null,ch.n+"还在生你的气。")}]);
 if(!isCult(id)&&c.st>=2)o.push([tag+"助她破境（献破境丹，延寿）",function(){if(isCult(id))return say("她已踏上仙途。");var k=anyT("d:破境:",0);if(!k)return say("需要破境丹。");take(k);c.cult=1;c.lx+=120;return say(ch.n+"引气入体，从此踏上仙途。（寿元大增）"+addQy(id,8))},!anyT("d:破境:",0)]);
 return o}}
/* 阿萤在任务后移居青云镇吴瞎子的茶摊：同时挂在 ay 与 wxz 名下，按当前所在地只显示一处 */
function regNPC(npc,id){if(!f("npcOptions"))return;A.npcOptions(npc,function(){var ch=CH[id];if(ch.at&&ch.at()!=npc)return[];return opts(id)()})}
/* ---------------- 相遇（新角色） ---------------- */
var MEET={
 zfy:{z:[3],l:["血煞魔渊","白骨荒漠","黄沙城"],minR:2,t:"血雾里，一个红衣银面的女子倚着断墙，肩头插着三枚正道的透骨钉，却还在笑：“看什么？要么帮我，要么滚。”",
  c:[["替她拔钉疗伤",function(){meet("zfy");return say("她咬着牙一声没吭。临走时扔给你一串血玉铃的碎片：“我叫祝绯烟。欠你的，记着。”")}],["转身离开",function(){}]]},
 qt:{z:[1],l:["万妖山脉","赤焰谷"],minR:1,t:"你放在一旁的灵果少了一个。树上传来咔嚓咔嚓的声音——一只青色小狐狸抱着果子，冲你眨了眨眼。",
  c:[["“慢点吃，还有。”",function(){meet("qt");return say("小狐狸跳下树，落地时化作一个赤足青衣的女子：“你这人修倒是大方。我叫青棠，记住了。”")}],["追！",function(){meet("qt");return say("你追了三座山头，她才停下来化成人形，笑得喘不过气：“好啦好啦，还你——吃剩的。”她叫青棠。")}]]},
 xhy:{z:[4],l:["极北冰原","剑冢","寒渊"],minR:2,t:"风雪里一道剑光直取你的眉心，堪堪停在一寸之外。白衣女子收剑：“反应还行。我叫萧寒衣，北域我没输过——跟我打一场。”",
  c:[["拔剑应战",function(){meet("xhy");call("fight",{n:"萧寒衣（比剑）",l:Math.max(call("lv")||0,8),spar:true,key:"rm|spar|xhy"})}],["“改日。”",function(){meet("xhy");return say("“怕了？”她冷笑，“我会再来找你。”")}]]},
 gqh:{l:["青云宗"],minR:0,sect:1,t:"山门石阶上，一位青衫师姐叫住你：“新来的？道袍穿反了。”她替你理好衣襟，“我是内门顾青禾。有不懂的，来藏经阁找我。”",
  c:[["“多谢师姐。”",function(){meet("gqh");return say("她笑了笑，抱着一摞经卷走了。")}]]}};
function meet(id){var c=C(id);if(c.met)return;c.met=1;c.tm=MO();c.ly=YR();sync();log("【初遇】"+CH[id].n+"——"+firstLine(id),"g")}
function meetReady(id){var m=MEET[id],c=C(id);if(c.met||!G())return false;if(R()<m.minR)return false;if(m.sect&&call("sect")<0)return false;var l=curLoc();return m.l.indexOf(l)>=0}
/* ---------------- 改缘：三生石签 ---------------- */
var RED={l:["青云镇","天都城","百蛮城","东海蓬莱"],t:"街角有座小小的月老祠，香火冷清。祠前一块青黑的石头，据说是三生石的碎片。"};
function redNode(){var s=RS(),mets=ORDER.filter(function(id){return s.c[id].met&&isAdult(id)&&!s.c[id].gone&&!isDead(id)});
 if(!mets.length)return say("你在祠前站了一会儿，不知该为谁求签。");
 return say(RED.t,mets.map(function(id){var c=s.c[id];return["为"+CH[id].n+"求一支签"+(c.lot?"（已求过）":""),function(){c.lot=1;var t=tier(c),om=RF("omens",t>=3?"上":t==2?"中":"下"),txt=LOTS[t]+(om?"<br>"+fillT(pick(om),id):""),can=t>=1&&t<=2&&!c.rv&&!s.ty;if(can)s.ty=1;
   if(can&&rnd()<.25+stat("机缘")/200){c.rv=1;c.cap=0;return say(txt+"<br>签刚落地，三生石忽然微微发烫——你与"+CH[id].n+"的缘分，似乎被改写了。（一世仅此一次）")}
   return say(txt+(t==0?"<br><small>庙祝摇头：“强求不得。”</small>":can?"<br><small>三生石毫无动静。此生的改缘之机，已经用掉了。</small>":""))},!!c.lot]}).concat([["离开",function(){}]]))}
/* ---------------- 钩子 ---------------- */
var lastM=-1,lastA="",lastF=null;
function onMonth(){if(!G())return;var m=MO();if(m==lastM)return;lastM=m;var s=RS();sync();festNow();
 if(m%12==0){savePrev();jealousTick();dangerTick();ageTick();yearGifts();dreams();decay();questSync()}}
function yearGifts(){var s=RS();ORDER.forEach(function(id){var c=s.c[id];if(c.st<2||c.gone||isDead(id))return;
 if(c.st>=4){var t=Math.min(8,R()),lp=pick(CH[id].likes.filter(function(x){return x!="g"}))||"h",k=lp=="d"?"d:"+pick(["回春","培元","淬体","凝神"])+":"+t:lp+":"+t;c.yg=k;call("addItem",k,1);log("【道侣】"+CH[id].n+"出关时在你枕边留了"+call("itemName",k)+"和一张字条：“记得吃饭。”","g")}
 else if(c.gi&&RF("gift_in_use",PER[id])&&rnd()<.5)log("【情缘】"+rl(id,["gift_in_use",PER[id]],"",c.gi),"mu");
 else if(rnd()<.6)log("【传音】"+CH[id].n+"传音问你近况，末了说："+pick(["“桂花开了。”","“你上次送的东西，我一直带着。”","“没什么，就是想听听你的声音。”"]),"mu")})}
function dreams(){var s=RS();ORDER.forEach(function(id){var c=s.c[id];if(c.met>=2&&tier(c)==3&&!c.dm&&rnd()<.3){c.dm=1;log("【梦】你梦见一处从未去过的地方，"+CH[id].n+"站在桥头，像是等了你很多年。","mu")}})}
function decay(){var s=RS();ORDER.forEach(function(id){var c=s.c[id];if(c.met&&c.st<3&&c.ly<YR()-1&&c.qy>0)c.qy-=1})}
/* 与任务线联动：相关任务每推进一阶，情意+4（救人类阶段更多）；任务道侣结局通过 questDao() 同步 */
var QMAP={ycs:"ycs",ay:"ay",lsn:"lsn"};
function questSync(){var s=RS();Object.keys(QMAP).forEach(function(id){var q=qsq(QMAP[id]);if(!q||!q.s)return;var c=s.c[id];var seen=c.qv.s||0;if(q.st>seen){var d=q.st-seen;c.qv.s=q.st;if(isAdult(id))addQy(id,4*d)}})}
function onArrive(loc){if(!G())return;if(loc+MO()==lastA)return;lastA=loc+MO();sync();
 /* 到访有未结识偶遇红颜的地点时给出线索提示，防止玩家不知道如何触发剧情 */
 for(var i=0;i<ORDER.length;i++){
  var id=ORDER[i],m=MEET[id],c=C(id);
  if(!m||!c||c.met||m.l.indexOf(loc)<0)continue;
  if(meetReady(id)){log("【奇缘感应】此地似有「"+CH[id].n+"」的气息，在"+loc+"历练探索极易与她偶遇相识。","g");break}
  else if(id=="gqh"&&call("sect")<0){log("【山门传闻】青云宗藏经阁内门师姐「顾青禾」只见同门弟子，先入宗再历练即可相识。","mu");break}
 }
}
function onFight(key,won,e){if(!key||key.indexOf("rm|")!=0)return;if(e&&e===lastF)return;lastF=e;var p=key.split("|"),k=p[1],id=p[2],c=C(id);if(!c)return;
 if(k=="spar"){if(won){addQy(id,6);if(id=="xhy"&&!c.met)meet("xhy");log(CH[id].n+(won?"收剑，深深看了你一眼。":""),"mu")}else addQy(id,3)}
 else if(k=="rescue"){if(won){addQy(id,15);log("你杀穿重围，把"+CH[id].n+"救了出来。她靠在你背上，第一次哭了。","g")}else{addQy(id,-5)}}
 else if(k=="danger"){c.danger=null;if(won){addQy(id,15);if(!c.rv&&tier(c)>=1&&tier(c)<=2&&rnd()<.3){c.rv=1;c.cap=0;log("【改缘】舍命相救，你与"+CH[id].n+"的缘分被改写了。","g")}log("你救下了"+CH[id].n+"。","g")}else{addQy(id,-8);log(CH[id].n+"趁乱脱身，却伤得不轻。","r")}}
 else if(k=="vow"){if(won&&setStage(id,3))log("萧寒衣收剑入鞘：“……愿赌服输。”她的耳朵红透了。","g");else log("萧寒衣：“再练十年再来。”","r")}
 else if(k=="adv"){if(won){addQy(id,8);call("addGold",Math.floor(60*Math.pow(1.95,R())));log("你与"+CH[id].n+"并肩一战，配合越发默契。","g")}}
 else if(k=="jspar"){var s=RS();s.dao.forEach(function(o){if(o!=id)addHm(id,o,won?10:5)});c.cold=-1;log(CH[id].n+"打完一架，气消了大半。","g")}}
function onKill(){}
function onBreak(){var s=RS();if(!s||s.dao.length<3)return;if(rnd()<.25+.05*(s.dao.length-3)){if(rnd()<.4+stat("道心")/60)log("【情劫】突破时识海里浮出几张熟悉的脸，你守住了本心。","g");else{call("hurt",.25);call("addStat","道心",-1);log("【情劫】情丝缠心，突破时心魔骤起，你受了内伤。道心-1。","r")}}}
function onEncounter(){if(!G())return false;var s=RS(),l=curLoc();
 if(jq().length){var j=jq().shift();var n=jealousCard(j);if(n){n.title="醋海生波";A.dialog(n);return true}}
 var d=dangerAt(l);if(d){A.fight({n:"围困"+CH[d].n+"的强敌",l:(call("lv")||0)+1,boss:true,key:"rm|danger|"+d});return true}
 /* 大幅提高历练初遇红颜概率并加入递增保底：青云宗师姐顾青禾首遇65%/第2次必遇；其余红颜首遇55%/次遇80%/第3次必遇 */
 for(var i=0;i<ORDER.length;i++){
  var id=ORDER[i];
  if(MEET[id]&&meetReady(id)){
   var c=C(id),tries=(c.mp||0)+1;c.mp=tries;
   var prob=id=="gqh"?(tries>=2?1:.65):(tries>=3?1:tries==2?.8:.55);
   if(rnd()<prob){c.mp=0;var m=MEET[id];A.dialog({title:"红颜初遇",t:m.t,c:m.c});return true}
  }
 }
 if(RED.l.indexOf(l)>=0&&rnd()<.06){A.dialog(Object.assign(redNode(),{title:"月老祠"}));return true}
 return false}
/* ---------------- 情缘面板数据 ---------------- */
function yhint(c){if(!c.lot&&c.met<5)return"缘分未明";return["擦肩无波","缘分清浅","缘分尚可","似有前缘"][tier(c)]}
function qyTxt(c){return c.qy<20?"淡如水":c.qy<50?"渐生情愫":c.qy<90?"情意渐浓":c.qy<140?"情深意切":"生死相许（可双修）"}
function romanceList(){var s=G()?RS():null;if(!s)return[];var out=[];ORDER.forEach(function(id){var c=s.c[id],ch=CH[id],loc=ch.at&&ch.at()=="wxz"?"青云镇":ch.loc,m=MEET[id];
 var hint=c.met?"":ch.npc?"可前往"+loc+"拜访"+ch.n:"在"+(m&&m.l?m.l.join("、"):loc)+"历练偶遇"+(m&&m.minR?"（需"+call("realmName",m.minR)+"）":"")+(m&&m.sect?"（需入青云宗）":"");
 out.push({id:id,n:ch.n,met:!!c.met,stage:c.met?STG[c.st]:"未结识",st:c.gone?"gone":isDead(id)?"dead":!c.met?"unmet":c.st>=4?"partner":"met",yuan:c.met?yhint(c):"尚未结识",qy:c.met?qyTxt(c):"素昧平生",stance:!c.met?"未知":c.sr?ch.stance:"未知",
  age:isDead(id)?"已故":ageOf(id)+"岁",life:isCult(id)?"修士":"凡人·约"+Math.max(0,spanOf(id)-ageOf(id))+"年寿元",loc:loc,cold:c.cold>MO(),danger:c.danger?c.danger.loc:null,likes:c.seen?likeHint(id):"尚不清楚",hint:hint,d:ch.d||ch.per})});return out}
function list(){var r=romanceList(),out=[],s=G()?RS():null;if(!s)return out;
 r.forEach(function(x){if(x.st=="unmet")return;var d=x.stage+"·"+x.yuan+"·"+x.qy+"·态度："+x.stance+"·"+x.age+(x.st=="gone"?"·已离去":"");
  if(x.danger)out.push({id:"rm_"+x.id,n:"【情缘】救"+x.n,st:"active",d:x.n+"在"+x.danger+"遇险！",hint:"两年内前往"+x.danger+"历练",who:x.n+"@"+x.danger});
  else if(x.cold)out.push({id:"rm_"+x.id,n:"【情缘】哄"+x.n,st:"active",d:x.n+"正与你冷战。",hint:"去找"+x.n+"，选择「哄她」",who:x.n+"@"+x.loc});
  out.push({id:"rmi_"+x.id,n:"【情缘】"+x.n,st:"romance",d:d,desc:d,hint:"",who:x.n+"@"+x.loc})});
 if(s.dao.length)out.push({id:"rm_sum",n:"【情缘】道侣",st:"romance",d:s.dao.map(function(x){return CH[x].n}).join("、")+"　魅力"+charm()+"·风流"+fengliu(),who:""});return out}
/* 供任务模块调用：任务里的“结为道侣”结局必须经过情缘闸门 */
function canDao(id){if(!G())return false;var c=C(id);if(!c||c.gone||isDead(id))return false;return isAdult(id)&&capOf(id)>=4}
function questDao(id){var c=C(id);if(!c)return false;if(!isAdult(id))return false;if(capOf(id)<4)return false;c.sr=1;c.st=Math.max(c.st,3);c.qy=Math.max(c.qy,85);var r=canStage(id,4);
 if(r.indexOf("exclo:")==0)leave(r.slice(6),"你另结道侣。");if(r=="excl")RS().dao.slice().forEach(function(x){if(x!=id)leave(x,"你另结道侣。")});doDao(id);return true}
/* ---------------- 初始化 ---------------- */
function chainHooks(){var Q=window.QuestModule;if(!Q||Q.__rmChained)return;Q.__rmChained=1;
 ["onMonth","onArrive","onKill","onFight","onBreak"].forEach(function(h){var o=Q[h];Q[h]=function(){var r;try{if(o)r=o.apply(Q,arguments)}catch(e){console.error(e)}try{RM[h].apply(RM,arguments)}catch(e){console.error("RomanceModule."+h,e)}return r}});
 var ol=Q.list;Q.list=function(){var a=[];try{a=ol?ol.apply(Q,arguments)||[]:[]}catch(e){}try{a=a.concat(list())}catch(e){console.error(e)}return a}}
var inited=false;
function init(api){if(inited)return;inited=true;A=api;
 ORDER.forEach(function(id){var j=CH[id].joint;if(f("defTech"))A.defTech(j[0],j[1]);if(!CH[id].npc){NEWNPC[id]=mkNPC(id)}});
 if(f("addNPC"))ORDER.forEach(function(id){if(!CH[id].npc){A.addNPC(id,NEWNPC[id])}});sync();
 regNPC("ycs","ycs");regNPC("ay","ay");regNPC("lsn","lsn");["zfy","qt","xhy","gqh"].forEach(function(id){regNPC(id,id)});
 if(f("addEncounter"))A.addEncounter(onEncounter);
 if(f("addEvent"))A.addEvent({t:RED.t,l:RED.l,if:function(){return !!G()&&ORDER.some(function(id){return C(id).met})},c:[["进祠求签",function(){A.dialog(Object.assign(redNode(),{title:"月老祠"}))}],["离开",function(){}]]});
 chainHooks();
}
var RM=window.RomanceModule={_loaded:1,init:init,onMonth:onMonth,onArrive:onArrive,onKill:onKill,onFight:onFight,onBreak:onBreak,list:list,romanceList:romanceList,romanceActions:function(id){return opts(id)()},canDao:canDao,questDao:questDao,
 _debug:{PER:PER,RF:RF,fillT:fillT,firstLine:firstLine,yearGifts:yearGifts,festNow:festNow,leaveLog:null,leave:leave,capScene:capScene,ageTick:typeof ageTick!="undefined"?ageTick:null,CH:CH,RS:RS,C:C,canStage:canStage,setStage:setStage,talk:talk,gift:gift,heartReady:heartReady,runHeart:runHeart,doDao:doDao,proposeDao:proposeDao,jq:jq,jealousCard:jealousCard,repairCard:repairCard,giftVal:giftVal,daoWhy:daoWhy,isCult:isCult,tier0:tier0,jealousTick:jealousTick,meet:meet,isAdult:isAdult,tier:tier,capOf:capOf,opts:opts,invite:invite,festNow:festNow,addQy:addQy,sync:sync,onEncounter:onEncounter,redNode:redNode}};
window.addEventListener("load",function(){setTimeout(function(){if(!inited&&typeof QAPI!="undefined")try{init(QAPI)}catch(e){console.error("RomanceModule.init",e)}},0)});
})();
