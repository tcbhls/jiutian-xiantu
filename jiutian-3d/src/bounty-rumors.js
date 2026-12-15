import { coinYield } from "./ziwei-bonus.js";
// 四城告示共用一份揭榜凭据。只存任务种子与进度，换区/读档重造实体，不保存网格和回调。
import { VB, disposeTree } from "./gfx.js";
import { ITEMS, bagAdd, bagCount } from "./items.js";
import { REALMS } from "./data.js";
import { SEASONS, timeOf } from "./daytime.js";
import { clamp, owns, record } from "./runtime.js";

const CITIES = {
  town: { n:"青云镇", board:[2.5,6.9], site:[-4,29], dir:"南门外，沿官道向南至草甸西侧",
    gang:["截镖客·彭魁","落雁刀·梁荆","赤须客·丁彪"], mob:"wolf", enemy:"噬血山狼", raw:["iron","herb","copper"] },
  sea: { n:"望潮镇", board:[4.1,1.8], site:[19.6,5], dir:"栈桥口向东，沿岸至浅滩北端",
    gang:["断帆盗·伍浪","伪渡使·谢潮","白鲨客·尹七"], mob:"crab", enemy:"残礁铁蟹", raw:["core2","redherb","iceiron"] },
  tianji: { n:"天机城", board:[3.5,10.3], site:[-7,25], dir:"出南关至演星原，阵盘西侧",
    gang:["逆星子·闻晦","窃阵师·黎弦","乌简客·步铎"], mob:"bandit", enemy:"劫阵游匪", raw:["iceiron","copper","redherb"] },
  huangsha: { n:"黄沙城", board:[-10,5.7], site:[9,10], dir:"穿过枯骨关往东南，白骨荒漠南坡",
    gang:["冷骨刃·伏六","鬼灯客·聂双","沉沙手·冉狄"], mob:"sand_corpse", enemy:"迷途沙尸", raw:["core2","iceiron","copper"] }
};
const MAPS = Object.keys(CITIES), TYPES = ["hunt","supply","patrol"];
const TIERS = ["炼气","筑基","金丹","元婴","化神"];
const tier = s => Math.max(0, Math.min(4, Math.floor((s.realm-1)/4)));
const key = a => a.city+":"+a.type;
const stamp = a => a.day+":"+key(a)+":"+a.rank;
const city = id => owns(CITIES,id) ? CITIES[id] : null;
const count = (n,max=1e8) => Math.floor(clamp(n,0,max));

// 每三日一季，十二日一年。节气从游戏时钟派生；长时间闭关只播最新一条。
const WN = [
  { id:"crop", n:"灵草丰收", effect:"野外采药每丛多得一株，矿物不变。",
    lines:["药王谷开山，春雨一夜浇透九州，昨日采空的草甸又冒了新芽。","散修盟为一株九叶灵芝争了三日，回头才见满山新绿。"] },
  { id:"market", n:"黑市折价", effect:"黑市摊位货价八折，正市不变。",
    lines:["南来商队赶在汛前抵关，鬼市七家铺子挑灯抛货。","黄沙城的驼铃一路响到青云镇，行商急着脱手，肯让两成。"] },
  { id:"relic", n:"秘境现世", effect:"野外战利品掉率增五成，秘境内翻倍。",
    lines:["幽冥海黑潮退去三日，海底露出仙舟残骸。妖兽踏潮而出，鳞间尽是异宝。","天机阁推演灵潮将涨，旧秘境重现人间，山中群妖竞相衔宝。"] },
  { id:"lecture", n:"天机论道", effect:"打坐修为增两成，听讲可悟本境所需修为的 8%，每季一次。",
    lines:["天机阁遣纸鹤传道四城：心如星盘，定处乃见群星流转。","剑冢异响，天机阁借钟声传法。第一响问剑，第二响问心，第三响却寂然。"] }
];
function seasonOf(day) {
  const index = Math.floor((day-1)/3), year = Math.floor(index/4)+1;
  const w = WN[index%4];
  return { ...w,index,year,season:SEASONS[(day-1)%12],line:w.lines[(year-1)%w.lines.length] };
}

// 显示、读档和结算一律用同一份报价，避免更改存档中的灵石数字或压境接单后提价。
function order(a) {
  const {day,rank,city:id,type} = a, c = CITIES[id], seed = (day+rank+MAPS.indexOf(id))%3;
  const coin = [95,220,410,700,1100][rank], rep = 6+rank*3, contrib = [8,16,27,45,72][rank];
  if (type==="hunt") return { n:"缉拿流窜恶修", target:c.gang[seed], need:1,
    coin:coin*2, rep:rep*2, contrib:contrib*2 };
  if (type==="supply") {
    const item = c.raw[seed];
    return { n:"急征奇珍灵材", item, target:ITEMS[item].n, need:2+Math.floor(rank/2),
      coin,rep,contrib };
  }
  return { n:"护境清剿", target:c.enemy, need:3+Math.floor(rank/2),
    coin:Math.floor(coin*1.5),rep:rep+4,contrib:Math.floor(contrib*1.5) };
}

export function migrateBounties(s) {
  const day = timeOf(s.clock).day;
  const old = record(s.bounties) ? s.bounties : {};
  const d = s.bounties = { day, done:{}, active:null, lecture:-1, news:-1 };
  s.renown = count(s.renown);
  for (const k of ["lecture","news"]) if (Number.isInteger(old[k]) && old[k]>=0 && old[k]<=Math.floor((day-1)/3)) d[k]=old[k];
  if (old.day===day && record(old.done)) for (const c of MAPS) for (const t of TYPES) {
    if (old.done[c+":"+t]===1) d.done[c+":"+t]=1;
  }
  const a = old.active;
  if (!record(a) || !city(a.city) || !TYPES.includes(a.type) || !Number.isInteger(a.day) || a.day<1 || a.day>day ||
      !Number.isInteger(a.rank) || a.rank<0 || a.rank>tier(s) || a.day===day && d.done[key(a)]) return;
  d.active = { day:a.day, city:a.city, type:a.type, rank:a.rank, kills:count(a.kills,order(a).need) };
}

// 一块木榜仅合批为一个网格；随地图回收，不向场景缓存追加常驻标签。
function makeBoard() {
  const b = new VB();
  for (const x of [-.82,.82]) b.boxB(x,-.13,0,.14,2.26,.15,0x6c3824)
    .boxB(x,-.05,0,.28,.32,.28,0x968475).box(x,1.97,0,.19,.12,.2,0xc19b51);
  b.box(0,1.28,0,1.66,1.15,.12,0x80462a).box(0,1.94,0,2.16,.18,.55,0x284346)
    .box(0,2.07,0,1.91,.13,.34,0x48635c).box(0,.67,0,1.95,.1,.21,0x542e21);
  for (const x of [-.49,0,.49]) {
    b.box(x,1.3,.075,.39,.79,.03,x===0 ? 0xffdf9c : 0xe7cea1);
    for (const dx of [-.08,0,.08]) b.box(x+dx,1.4,.095,.025,.24+dx,.02,0x745136);
    b.box(x+.08,1.04,.1,.1,.1,.02,0xb43d26);
  }
  return b.mesh();
}

export function createBounties(G) {
  const { ui, P, today } = G;
  let sign = null, label = null, bound = null, timer = 0;
  const state = () => {
    const s = G.S, day = today();
    if (s!==bound) { migrateBounties(s); bound=s; }
    const b = s.bounties;
    if (b.day!==day) { b.day=day; b.done={}; }
    return b;
  };
  const current = () => seasonOf(today());
  const discount = shop => shop==="black" && current().id==="market" ? .8 : 1;
  const harvest = () => current().id==="crop" ? 1 : 0;
  const trainMul = () => current().id==="lecture" ? 1.2 : 1;
  const dropMul = () => current().id!=="relic" ? 1 : G.mapId==="abyss" ? 2 : 1.5;
  const progress = a => a.type==="supply" ? bagCount(G.S,order(a).item) : a.kills;
  const defending = () => G.C3.defending() || G.C4.defending() || G.C5?.defending?.() || G.C5?.engaged?.();
  const locked = () => G.busy() || G.inDuel() || P.combat>0 || defending();
  const fail = msg => { ui.toast(msg); return false; };
  const save = text => { G.checkQuests(); G.refreshHud(); G.save(); G.sfx.quest(); ui.toast(text); return true; };

  function reset() {
    if (label) ui.removeLabel(label);
    if (sign) disposeTree(sign);
    sign=null; label=null; timer=0;
  }

  // 双向绑定任务与活体；普通同类、剧情暗探和上一次任务的击杀不计入本次。
  function summon(a) {
    if (!a || a.city!==G.mapId || a.type==="supply" || G.inDuel() || defending()) return;
    const c = city(a.city), o = order(a), hunt = a.type==="hunt";
    const live = G.foes.filter(f=>!f.dead && !f.removed && f.warrant===stamp(a));
    for (let i=live.length;i<o.need-a.kills;i++) {
      const offset = hunt ? [0,0] : [[0,0],[-2,-1],[2,1],[0,2],[-1,3]][a.kills+i];
      const x=c.site[0]+offset[0], z=c.site[1]+offset[1];
      const f=G.spawnFoe(-1,[hunt ? "scout_blood" : c.mob,x,z]);
      f.warrant=stamp(a);
      const hp = [175,580,1360,2280,3520][a.rank], atk = [13,27,47,76,108][a.rank];
      f.hp=f.mhp=hunt ? hp : Math.round(hp*.26);
      f.d={...f.d,n:o.target,hp:f.hp,atk:hunt ? atk : Math.floor(atk*.6),
        xp:0,coin:[0,0],drop:[],respawn:0,countAs:"warrant_"+a.type,elite:hunt ? 1 : 0};
      const title=f.label.e.querySelector("span");
      if (title) title.textContent="悬赏 · "+o.target;
    }
  }
  function sync() {
    if (!G.S) return;
    const c=city(G.mapId), b=state();
    if (!c) return;
    if (!sign) {
      const [x,z]=c.board, y=G.groundH(x,z);
      sign=makeBoard(); sign.position.set(x,y,z); G.W.group.add(sign);
      label=ui.label("sign","江湖悬赏榜",{x,y:y+2.35,z});
    }
    summon(b.active);
  }
  function spots() {
    const c=city(G.mapId);
    if (!c) return [];
    const [x,z]=c.board;
    return [{x,z,r:1.85,text:"查看悬赏榜",fn:()=>G.openMenu("悬赏")}];
  }
  function update(dt) {
    timer-=dt;
    if (timer>0 || !G.S) return;
    timer=.5;
    const b=state(), w=current();
    if (b.active && !locked() && b.active.city===G.mapId) summon(b.active);
    if (b.news!==w.index && !locked() && !ui.dlgOpen && !ui.panelOpen && P.medT<=0) {
      b.news=w.index;
      ui.toast(`江湖传闻 · ${w.n}：${w.effect}`);
    }
  }
  function onKill(f) {
    if (!f.warrant || f.warrantPaid || !f.dead || f.duel || f.removed) return;
    const a=state().active;
    if (!a || a.city!==G.mapId || f.warrant!==stamp(a) || a.type==="supply") return;
    f.warrantPaid=true;
    const o=order(a); a.kills=Math.min(o.need,a.kills+1);
    ui.toast(a.kills===o.need ? "悬赏已成 · 可在悬赏页交付" : `${o.target} · ${a.kills} / ${o.need}`);
  }

  function accept(type,id=G.mapId,day=today(),rank=tier(G.S)) {
    const b=state();
    if (!city(id) || id!==G.mapId || !TYPES.includes(type) || b.active || day!==today() ||
      rank!==tier(G.S) || b.done[id+":"+type]) return false;
    if (locked()) return fail("请先脱战再揭榜");
    const a=b.active={type,city:id,day,rank,kills:0};
    return save("揭榜 · "+order(a).n+" · "+order(a).target);
  }
  function claim(a=state().active) {
    const b=state();
    if (!a || a!==b.active) return false;
    if (locked()) return fail("请先脱战再交付");
    const o=order(a);
    if (progress(a)<o.need) return fail("还未达到交付条件");
    // 先销凭据，再发奖励；贡献回调也会刷新任务，重入时不能再次交付。
    b.active=null;
    if (a.day===today()) b.done[key(a)]=1;
    if (o.item) bagAdd(G.S,o.item,-o.need);
    const coins=coinYield(G.S,o.coin); G.S.coin+=coins;
    G.S.renown+=o.rep;
    G.API.contrib(o.contrib);
    return save(`兑赏 · 灵石 +${coins} · 贡献 +${o.contrib} · 声望 +${o.rep}`);
  }
  function abandon(a=state().active) {
    const b=state();
    if (!a || a!==b.active) return false;
    if (locked()) return fail("请先脱战再撤榜");
    b.active=null;
    for (const f of [...G.foes]) if (f.warrant===stamp(a)) G.removeFoe(f);
    return save("揭榜凭据已退回 · 未扣除灵材");
  }
  function listen() {
    const w=current(), b=state(), need=REALMS[G.S.realm].need;
    if (w.id!=="lecture" || b.lecture===w.index) return false;
    if (locked()) return fail("请先脱战再听讲");
    if (!need || G.S.xp>=need) return fail("修为已满，宜先破境");
    b.lecture=w.index;
    G.gainXp(Math.ceil(need*.08));
    return save("钟声入定 · 你在尾音里听见了自己的呼吸");
  }
  function menu(name,acts,reopen) {
    if (name!=="悬赏") return "";
    const s=G.S,b=state(),w=current(),rank=tier(s),day=today(),map=G.mapId;
    const button=(n,fn) => {
      const i=acts.push(()=>{ if (G.S!==s) return; fn(); reopen(); })-1;
      return `<button class="op" data-i="${i}">${n}</button>`;
    };
    const row=(title,desc,buttons="")=>`<div class="li"><div><b>${title}</b><br><small>${desc}</small></div>${buttons}</div>`;
    const reward=o=>`灵石 ${coinYield(G.S,o.coin)} · 贡献 ${o.contrib} · 声望 ${o.rep}`;
    let body=`<div class="row"><b>第${w.year}年 · ${w.season}</b><span>江湖声望 ${s.renown}</span></div>`;
    const lecture=w.id==="lecture" ? (b.lecture===w.index ? "已听讲" : button("听讲悟道",listen)) : "";
    body+=row("传闻 · "+w.n,w.line+"<br>"+w.effect,lecture);
    const a=b.active;
    if (a) {
      const o=order(a), c=city(a.city), n=progress(a);
      const direction=o.item ? "随身交付，提交时扣除灵材" : c.dir+`（${c.site.join("，")}）`;
      body+=row(`在办 · ${c.n} · ${o.target} ${n}/${o.need}`,direction+"<br>"+reward(o),
        n>=o.need ? button("交付领赏",()=>claim(a)) : button("退榜",()=>abandon(a)));
    }
    body+="<p><small>四城每日换榜，揭榜限在本城；可携一单远行，跨日仍有效。完成后随处兑赏。</small></p>";
    for (const id of MAPS) {
      if (id!==map && city(map)) continue;
      const c=city(id);
      body+=`<p><b>${c.n} · ${TIERS[rank]}榜</b> <small>告示牌（${c.board.join("，")}）</small></p>`;
      for (const type of TYPES) {
        const offer={city:id,type,rank,day},o=order(offer);
        const done=b.done[key(offer)], busy=a && a.city===id && a.type===type;
        const action = done ? "已兑赏" : busy ? "已揭榜" : a || map!==id ? "" :
          button("揭榜",()=>accept(type,id,day,rank));
        body+=row(o.n+" · "+o.target+" ×"+o.need, reward(o),action);
      }
    }
    return body;
  }
  function page(reopen=()=>G.openMenu("悬赏")) {
    const acts=[];
    return {body:menu("悬赏",acts,reopen),acts};
  }
  return { page,menu,spots,sync,reset,update,onKill,current,discount,harvest,trainMul,dropMul,
    accept,claim,abandon,listen };
}
