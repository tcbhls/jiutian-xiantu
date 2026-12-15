import { fate,fit,learnRate } from "./ziwei-bonus.js";
// 身法与道统、器灵分开保存。未另列的高重参数继承前一重。
import { clamp, owns, record } from "./runtime.js";
import { glyph, dist, point, within, live, moveTo, shield, heal } from "./combat-shapes.js";
import { groundH } from "./world.js";
import { movementCue } from "./movement-effects.js";
import { MOVE_ICONS } from "./movement-vfx.js";

function art(id, n, lb, mp, clue, color, shape, school, levels) {
  let prior = { charges: 1, dur: .22, inv: 0 };
  return { n, lb, mp, clue, school, icon: MOVE_ICONS[id] || glyph(lb[1], color, shape), color: parseInt(color.slice(1), 16),
    levels: levels.map(([dist, cd, desc, xp, coin, extra], i) => {
      prior = { ...prior, ...extra };
      return { ...prior, lv:i+1, dist, cd, mp, desc, xp, coin };
    }) };
}
export const MOVE_ARTS = {
  ma_wind: art("ma_wind","御风步","御风",0,"入门即得","#8ee7be",1,null,[
    [3.6,.78,"踏风避险，不耗灵力。",0,0,{inv:.30}],
    [4.5,.64,"落地后 1.5 秒移速 +15%。",220,90,{dur:.24,inv:.38}],
    [5.4,.56,"可连闪两次，贴身避开蓄力时回灵 12。",650,260,{inv:.46,charges:2}]]),
  ma_cloud: art("ma_cloud","踏雪流云步","流云",4,"青云宝库兑换、问剑胜秦烈或与寒玉剑共鸣。","#91dcff",1,"sword",[
    [4.2,1.05,"穿敌而过，起步处留霜云减速 1.5 秒。",0,0,{inv:.34,echo:1.5}],
    [5,.92,"残影维持 2.2 秒，消散时寒霜剑环炸裂。",360,150,{inv:.42,echo:2.2}],
    [5.8,.82,"穿敌施加冻伤易伤，下一击普攻必暴。",950,380,{inv:.48}]]),
  ma_maze: art("ma_maze","萤火迷踪步","迷踪",5,"阿萤好感达 60，或在东海、天机城助她脱险。","#c7f179",0,"gourd",[
    [4,1.20,"原地留下萤火幻身，诱敌 1.8 秒。",0,0,{inv:.36,echo:1.8}],
    [4.8,1.05,"诱敌 2.6 秒；幻身星爆致盲并打断蓄力。",420,180,{inv:.44,echo:2.6}],
    [5.6,1.05,"双闪，星爆使敌受暴率 +15%，极限脱困回灵 8。",1100,420,{charges:2}]]),
  ma_bull: art("ma_bull","金刚踏罡冲","踏罡",0,"完成武沧的石锁试炼，或与赵大川守城。","#ffd576",2,"body",[
    [3.8,1.15,"8% 气血盾，冲撞霸体减伤 70%，震退沿途敌人。",0,0,{dur:.28,shield:.08}],
    [4.8,1,"12% 气血盾，霸体延长 0.5 秒，破盾断蓄力。",400,160,{shield:.12}],
    [5.8,.88,"重踏震晕 0.9 秒，每撞中一人减冷却 0.22 秒。",1050,400]]),
  ma_shadow: art("ma_shadow","血影瞬步","瞬步",6,"黄沙黑市购得，或收下韩崇的封口金直入二重。","#ff8068",1,"saber",[
    [4.6,1.2,"瞬间越过地面险阵，无飞行过程。",0,0,{inv:.28,dur:0}],
    [5.8,1.02,"起落两端绽开血刃，伤者持续流血。",520,240,{inv:.36}],
    [6.8,.88,"朝敌闪至侧后，2.2 秒内普攻攻速 +25%。",1350,520,{inv:.44}]]),
  ma_thunder: art("ma_thunder","九霄雷光遁","雷遁",7,"助成周天星斗阵，或渡过元婴天劫。","#c29aff",2,"mage",[
    [5.2,1.15,"雷光疾掠，使沿途敌人感电。",0,0,{dur:.16,inv:.36}],
    [6.4,.98,"落点紫霄雷环麻痹 0.65 秒。",620,280,{inv:.44}],
    [7.5,.98,"两次连闪的落点间结成雷网，电击持续 2.5 秒。",1600,650,{charges:2}]])
};

export function ensureMovement(S) {
  const f = S.flags || {};
  if (!record(S.moveArts)) S.moveArts = {};
  const a = S.moveArts;
  for (const id in a) {
    const lv = Math.floor(clamp(Number(a[id]), 0, 3));
    if (!owns(MOVE_ARTS,id) || !lv) delete a[id]; else a[id] = lv;
  }
  a.ma_wind ||= 1;
  if (f.duelWon || S.gear?.includes("w_hanyu")) a.ma_cloud ||= 1;
  if (f.aySeaSaved || f.ayCitySaved || S.fav?.ay >= 60) a.ma_maze ||= 1;
  if (f.stoneLockDone || f.c4_tide === "hero_zdc") a.ma_bull ||= 1;
  if (f.c4_han === "bribed" && !S.dev?.practiceShadow) a.ma_shadow = Math.max(2,a.ma_shadow || 0);
  if (f.gate_元婴 || f.c4_star === "take_fire" || f.c4_star === "nine_palace" || S.realm >= 13) a.ma_thunder ||= 1;
  if (!owns(a,S.moveSlot) || !owns(MOVE_ARTS,S.moveSlot)) S.moveSlot = "ma_wind";
}

const charts=[new WeakMap(), new WeakMap()];
export function moveLevel(S,id,lv) {
  const a=MOVE_ARTS[id]?.levels[lv-1];
  if(!a || !S.ziwei) return a;
  const adjusted=charts[S.flags.zwStarDone?1:0];
  let levels=adjusted.get(S.ziwei);
  if(!levels) { levels=new Map(); adjusted.set(S.ziwei,levels); }
  if(!levels.has(a)) levels.set(a,{...a,cd:+(a.cd*fate(S).dash).toFixed(3),xp:Math.ceil((a.xp||0)/learnRate(S))});
  return levels.get(a);
}
export function moveStats(S, id = S.moveSlot) {
  return moveLevel(S,id,S.moveArts[id]);
}

// 线段距离：以实际移动轨迹判定，避免低帧率跨过怪物、撞墙后隔墙造成伤害。
function touches(f, a, b, width) {
  const dx = b.x-a.x, dz = b.z-a.z;
  const k = clamp(((f.x-a.x)*dx+(f.z-a.z)*dz)/(dx*dx+dz*dz || 1),0,1);
  return Math.hypot(f.x-a.x-k*dx, f.z-a.z-k*dz) <= width + f.d.r;
}

export function createMovement(G) {
  const { P, fx, ui } = G;
  const stocks = new Map(), fields = [], bleeding = new Map();
  let dash, lastBolt, windT = 0, shadowT = 0, bullT = 0, flagT = 0, guaranteed = false;
  fx.movementVfx ||= {};
  const stats = () => moveStats(G.S);
  function stock(id = G.S.moveSlot) {
    const a = moveStats(G.S,id);
    let q = stocks.get(id);
    if (!q) { q = { count:a.charges, cd:0, max:a.charges }; stocks.set(id,q); }
    if (q.max !== a.charges) { q.count = clamp(q.count + a.charges - q.max,0,a.charges); q.max = a.charges; }
    return q;
  }
  function publish() {
    const q = stock();
    P.dashCharges = q.count; P.dashCd = q.cd;
  }
  function recharge(q, a, dt) {
    if (q.count >= a.charges) return;
    q.cd -= dt;
    while (q.cd <= 1e-8 && q.count < a.charges) {
      q.count++;
      q.cd = q.count === a.charges ? 0 : q.cd + a.cd;
    }
  }
  function equip(id) {
    ensureMovement(G.S);
    if (dash || !owns(MOVE_ARTS,id)) return false;
    if (!owns(G.S.moveArts,id)) {
      if (!G.DEV?.isFree()) return false;
      G.S.moveArts[id]=1;
    }
    G.S.moveSlot = id; lastBolt = null;
    publish(); G.refreshHud(); G.save(); return true;
  }
  function upgrade(id) {
    const S = G.S; ensureMovement(S);
    if (dash || !owns(MOVE_ARTS,id)) return false;
    if (!owns(S.moveArts,id) && !G.DEV?.isFree()) return false;
    const d = MOVE_ARTS[id], next = moveLevel(S,id,(S.moveArts[id]||0)+1);
    if (!next) return false;
    if (!G.DEV?.isFree()) {
      if (S.xp < next.xp || S.coin < next.coin) { ui.toast("修为或灵石不足"); return false; }
      if (next.lv === 3 && d.school && fit(S,d.school)!=="天命极契" && !S.flags["art_"+d.school]) {
        if (!(S.bag.star_iron >= 1)) { ui.toast("化境须有对应真解或一块星陨铁"); return false; }
        S.bag.star_iron--;
      }
      S.xp -= next.xp; P.xp = S.xp; S.coin -= next.coin;
    }
    S.moveArts[id]=next.lv;
    publish(); G.sfx.level(); G.refreshHud(); G.save(); return true;
  }
  function cue(id, phase, a, at, origin) {
    const payload = { fx, id, phase, level:a.lv, color:MOVE_ARTS[id].color, stats:a, origin, target:at, face:P.face, player:P };
    const draw = typeof fx.movementVfx === "function" ? fx.movementVfx : fx.movementVfx[id];
    if (draw) draw(payload); else movementCue(payload);
  }
  function hurt(f, mul, kb=0) {
    P.combat = 4;
    const r = dist(P,f) || 1;
    G.damageFoe(f,P.atk*mul,false,(f.x-P.x)/r,(f.z-P.z)/r,kb);
  }
  function interrupt(f) {
    if (f.state === "wind") { f.state = "chase"; f.cd = .85; f.stun = Math.max(f.stun,.45); }
  }
  function slash(at) {
    fx.bossSpinSlash(at.x,groundH(at.x,at.z),at.z,2,"blood");
    const epoch = G.combatEpoch;
    for (const f of within(G,at,2)) {
      hurt(f,.8);
      if (G.combatEpoch !== epoch) return false;
      if (live(f)) bleeding.set(f,{ n:4, t:.5 });
    }
    return true;
  }
  function cast(face = P.face) {
    if (G.busy() || dash || P.rootT > 0 || P.medT > 0 || P.fly) return false;
    const id = G.S.moveSlot, a = stats(), q = stock();
    if (!q.count) return false;
    if (P.mp < a.mp) { ui.toast("灵力不足"); return false; }
    const origin = point(P), lv = a.lv;
    G.interruptAttack(true);
    P.face = face; P.vx = P.vz = 0; P.mp -= a.mp;
    if (q.count === a.charges) q.cd = a.cd;
    q.count--; publish();
    P.dashT = P.dashDur = a.dur; P.inv = Math.max(P.inv,a.inv);
    if (G.S.eq.b === "b_yanqiu_flag") flagT = 2;
    G.sfx.dash(); cue(id,"start",a,origin,origin);
    if (lv === 3 && (id === "ma_wind" || id === "ma_maze") &&
      within(G,P,2.5).some(f => f.state === "wind")) {
      heal(G,0,id === "ma_wind" ? 12 : 8);
      ui.float("极限闪避",{x:P.x,y:P.y+1.8,z:P.z},"crit");
    }
    if (a.echo) fields.push({ ...origin,id,a,t:a.echo });
    if (id === "ma_bull") { shield(P,a.shield); bullT = a.dur + (lv >= 2 ? .5 : 0); }
    if (id === "ma_shadow") {
      const f = lv === 3 && G.EQ.nearestFoe(a.dist-.9,.8);
      const to = f ? point(f,-.88,f.face+.34) : point(P,a.dist);
      if (lv >= 2 && !slash(origin)) return true;
      moveTo(P,to); P.y = groundH(P.x,P.z);
      if (f) P.face = Math.atan2(f.x-P.x,f.z-P.z);
      if (lv >= 2 && !slash(P)) return true;
      if (lv === 3) shadowT = 2.2;
      cue(id,"end",a,point(P),origin);
    } else dash = { id,a,origin,face,hit:new Set() };
    G.refreshHud();
    return true;
  }
  function advance(dt) {
    if (!dash) return;
    const { id,a,face,hit,origin } = dash, from = point(P), epoch = G.combatEpoch;
    moveTo(P,point(P,Math.min(dt,P.dashT)*a.dist/a.dur,face));
    P.dashT = Math.max(0,P.dashT-dt);
    for (const f of G.foes) {
      if (!live(f) || hit.has(f) || !touches(f,from,P,.4)) continue;
      hit.add(f);
      if (id === "ma_cloud" && a.lv === 3) { f.frostT = 4; guaranteed = true; }
      if (id === "ma_thunder") f.shock = 5;
      if (id === "ma_bull") {
        if (a.lv >= 2) { f.shield = 0; interrupt(f); }
        if (a.lv === 3) recharge(stock(id),a,.22);
        P.combat = 4;
        G.damageFoe(f,P.atk*.95+P.maxHp*.06,false,Math.sin(face),Math.cos(face),7);
        if (epoch !== G.combatEpoch) return;
      }
    }
    fx.add({x:P.x,y:P.y+.75,z:P.z,vx:0,vy:.65,vz:0,life:.22,size:.28,color:MOVE_ARTS[id].color,glow:1,shrink:true});
    if (P.dashT > 1e-8) return;
    dash = null; P.dashT = 0;
    const end = point(P);
    if (id === "ma_wind" && a.lv >= 2) windT = 1.5;
    if (id === "ma_bull" && a.lv === 3) {
      fx.bossLeapSlam(P.x,groundH(P.x,P.z),P.z,2.8,"gold");
      for (const f of within(G,P,2.8)) { f.stun = Math.max(f.stun,.9); hurt(f,1.2); if (G.combatEpoch !== epoch) return; }
    }
    if (id === "ma_thunder" && a.lv >= 2) {
      for (const f of within(G,P,2.6)) { f.stun = Math.max(f.stun,.65); hurt(f,1); if (G.combatEpoch !== epoch) return; }
      if (a.lv === 3 && lastBolt) {
        fields.push({id,a,t:2.5,start:lastBolt,end,next:0});
        cue(id,"net",a,end,lastBolt); lastBolt = null;
      } else if (a.lv === 3) lastBolt = { ...end,t:a.cd };
    }
    cue(id,"end",a,end,origin); publish();
  }

  function update(dt) {
    const epoch = G.combatEpoch;
    windT = Math.max(0,windT-dt); shadowT = Math.max(0,shadowT-dt);
    bullT = Math.max(0,bullT-dt); flagT = Math.max(0,flagT-dt);
    if (lastBolt && (lastBolt.t -= dt) <= 0) lastBolt = null;
    for (const [id,q] of stocks) recharge(q,moveStats(G.S,id),dt);
    publish();
    for (const f of G.foes) if (f.frostT > 0) f.frostT = Math.max(0,f.frostT-dt);
    for (const [f,b] of bleeding) {
      if (!live(f)) { bleeding.delete(f); continue; }
      if ((b.t -= dt) <= 0) { hurt(f,.28); if (G.combatEpoch !== epoch) return; b.t += .5; if (!--b.n) bleeding.delete(f); }
    }
    for (let i = fields.length-1; i >= 0; i--) {
      const zone = fields[i]; if (!zone) continue;
      const { id,a } = zone;
      zone.t -= dt;
      if (zone.t <= 0) fields.splice(i,1);
      if (id === "ma_thunder") {
        if ((zone.next -= dt) <= 0) {
          zone.next += .32;
          for (const f of G.foes) if (live(f) && touches(f,zone.start,zone.end,.9)) {
            f.shock = 5; hurt(f,.52); if (G.combatEpoch !== epoch) return; fx.petLeopardZap(f.x,groundH(f.x,f.z),f.z);
          }
        }
        continue;
      }
      const ice = id === "ma_cloud";
      if (ice) for (const f of within(G,zone,2.6)) f.slowT = Math.max(.5,f.slowT || 0);
      if (zone.t > 0 || a.lv < 2) continue;
      cue(id,"burst",a,zone,zone);
      for (const f of within(G,zone,ice ? 2.6 : 3.5)) {
        if (!ice) {
          interrupt(f); f.blindT = 2;
          if (a.lv === 3) f.weakT = 5;
        }
        hurt(f,ice ? 1.45 : 1.2);
        if (G.combatEpoch !== epoch) return;
      }
    }
  }

  function reset(full) {
    fields.length = 0; bleeding.clear(); dash = lastBolt = null;
    guaranteed = false; windT = shadowT = bullT = flagT = P.dashDur = P.dashT = 0;
    if (full) { stocks.clear(); P.dashCharges = P.dashCd = 0; }
    else if (G.S) publish();
  }
  return { cast, advance, update, reset, stats, equip, upgrade, publish,
    refill() { stocks.clear(); publish(); },
    armored: () => bullT > 0,
    speed: () => windT > 0 ? 1.15 : 1,
    attackRate: () => shadowT > 0 ? 1.25 : 1,
    hurtMul: () => (flagT > 0 ? .8 : 1) * (bullT > 0 ? .3 : 1),
    takeCrit() { const ready = guaranteed; guaranteed = false; return ready; },
    decoy: f => fields.find(z => z.id === "ma_maze" && dist(f,z) < 9) || null
  };
}
