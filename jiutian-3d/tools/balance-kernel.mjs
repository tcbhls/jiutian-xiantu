// 由 browser-harness 序列化到临时档。只驱动战斗子循环，不模拟镜头顿帧、剧情，不携带宠物及队友。
// 毫秒是脚本耗时；seconds 和 meanTime 均为游戏内战斗时钟。默认每种配对的第一局保留完整特效。
export async function kernel({rounds=50,seed=12345,bosses,builds,offset=0,factors={},fullFxEvery=50,dt=.05,limit=60}={}) {
  const started=performance.now(), j=window.__jt;
  const {G,AI,EQ,MA,P,fx,gfx,input,ui,foes}=j;
  const rows=[], errors=[], undo=[], noop=()=>{};
  const moves=["ma_wind","ma_cloud","ma_maze","ma_bull","ma_shadow","ma_thunder"];
  const arts={
    sword:["gf_sword_bolt","gf_sword_rush"], saber:["gf_saber_wave","gf_saber_spin"],
    gourd:["gf_gourd_orbit","gf_gourd_storm"], mage:["gf_mage_ice","gf_mage_fire"],
    body:["gf_body_shield","gf_body_slam"]
  };
  const base=["w_old_sword","w_wood_saber","w_zhu_gourd","w_peach_staff","w_fuchen","w_wraps"];
  const rods=Array.from({length:6},(_,i)=>"w_ruyi:"+(i+1));
  const roster=[...base,...rods,...Object.keys(j.EQUIP).filter(k=>j.EQUIP[k].special)];
  const allBosses=Object.keys(j.FOES).filter(k=>j.FOES[k].boss);
  builds ??= roster; bosses ??= allBosses;
  if (!Number.isInteger(rounds) || rounds<1 || !Number.isInteger(offset) || offset<0 ||
      !(dt>=.01 && dt<=.05 && limit>=1 && limit<=180) || !Number.isInteger(fullFxEvery) || fullFxEvery<0 ||
      !builds.every(k=>roster.includes(k)) || !bosses.every(k=>allBosses.includes(k)) ||
      !builds.every(k=>Number.isFinite(factors[k] ?? 1) && (factors[k] ?? 1)>0)) throw Error("战斗样本参数无效");
  if (typeof j.updatePlayer!=="function") throw Error("压测需要最新的 updatePlayer 调试入口");
  // 进度对齐：同一首领下境界、护甲、功法重数一致，身法在每组配对内均匀轮换。
  const realms={boss:4,shenmo:8,puppetking:8,siren_gen:10,tide_avatar:12,licang:17,blood_lord:19};
  const rank=boss=>Math.min(j.REALMS.length-1,realms[boss] ?? 15);
  const gf=Object.fromEntries([...Object.values(arts).flat(),"gf_misc_meridian"].map(k=>[k,3]));
  let rand=1,action="",axis=[0,0],target=null,row=null,factor=1,nan=false,hits=0;
  const c=Math.cos(.3),s=Math.sin(.3);
  function rng() {
    rand^=rand<<13; rand^=rand>>>17; rand^=rand<<5;
    return (rand>>>0)/4294967296;
  }
  function reseed(ident) {
    // 散列仅依赖样本坐标，改变批大小、重排 boss / build 时复用相同的随机流。
    let key=2166136261;
    for (const ch of seed+":"+ident) key=Math.imul(key^ch.charCodeAt(0),16777619);
    rand=key||1;
  }
  function swap(o,key,value) {
    const orig=Object.getOwnPropertyDescriptor(o,key);
    undo.push(()=>orig ? Object.defineProperty(o,key,orig) : delete o[key]);
    o[key]=value;
  }
  const restored=mark=>{ while (undo.length>mark) undo.pop()(); };
  const countFx=()=>fx.timers.length+fx.objs.length+fx.meshFx.length+fx.rings.length+fx.P.length+AI.hazards.length;
  function headlessFx() {
    // 只省去纯装饰调用，战斗使用的定时、弹道、碰撞、区域、清理依旧由实际 FX 实现执行。
    const visual="hit blood burst dust sparkle add ring flashLight slashArc castSword runeCircle shieldDome flipbook " +
      "thunderRune thunderStrike bossRage bossSpinSlash bossLeapSlam petKunTide petLeopardZap pillar telegraph " +
      "abyssTelegraph abyssEruption spiralThrust moltenSlash baguaSkyStrike rockBurst swordArray";
    for (const k of visual.split(" ")) if (typeof fx[k]==="function") swap(fx,k,noop);
    swap(fx,"movementVfx",noop); swap(fx,"specialVfx",{});
    swap(fx,"projectile",o=>{
      const g=new j.THREE.Group();
      g.position.set(o.x,o.y,o.z);
      const p={g,t:0,life:1.6,speed:14,delay:0,...o};
      g.rotation.y=Math.atan2(p.dx,p.dz); g.visible=p.delay<=0;
      fx.objs.push(p); return p;
    });
  }
  function damage(f,dmg,...args) {
    if (!Number.isFinite(dmg*factor)) nan=true;
    if (!f || f.dead || f.removed) return;
    // 只在扣血时借用切磋的免结算路径；没有注册 duel 对手，仍实打至零血。
    // 这样不会写入任务击杀、引发对白、领经验升级。AI 更新时保留真实脱战与回巢。
    const hp=f.hp,duel=f.duel;
    f.duel=true;
    try { j.damageFoe(f,dmg*factor,...args); }
    finally { f.duel=duel; }
    hits++;
    if (f===target) row.damage+=Math.max(0,hp-f.hp);
    if (f.hp<=0) { f.dead=true; f.state="dead"; }
  }
  function valid(f) {
    if (!Number.isFinite(f.hp+f.x+f.z+f.cd+f.stun+(f.shield??0)+f.t)) return false;
    if (!Number.isFinite(P.hp+P.mp+P.x+P.y+P.z+P.face+P.shield+P.cd1+P.cd2+P.cd3+P.atkT+P.dashT)) return false;
    for (const p of fx.objs) if (!Number.isFinite(p.g.position.x+p.g.position.y+p.g.position.z+p.life+p.t)) return false;
    for (const h of AI.hazards) if (!Number.isFinite(h.t+h.r+h.x+h.z+h.dmg)) return false;
    for (const timer of fx.timers) if (!Number.isFinite(timer.t)) return false;
    return !nan;
  }
  function fight(index,style,spirit) {
    const f=target, move=moves[index%moves.length];
    G.S.moveSlot=move;
    P.dead=false; G.applyRealm(true); MA.publish();
    if (MA.stats().lv!==3) throw Error("身法未达三阶："+move);
    const angle=rng()*Math.PI*2,r=4.7+rng()*1.3;
    P.x=f.x-r*Math.sin(angle); P.z=f.z-r*Math.cos(angle); P.y=G.groundH(P.x,P.z); P.face=angle;
    f.face=angle+Math.PI; f.state="chase"; f.t=0; f.cd=.3+.9*rng();
    row.moveRuns[move]=(row.moveRuns[move]||0)+1;
    let elapsed=0, lock=0, frozen=0, lastDodge=-Infinity, lastState=-1, stale=0;
    // 以 18 局为一个身法 × 战术周期；穿插连段和后手反击，避免全员开场倾泻三招。
    const policy=(Math.floor(index/moves.length)+index)%3;
    const skip=new Set(),order=(Math.floor(index/moves.length)+index)%2 ? [2,1,3] : [1,2,3];
    row.policies[policy]++;
    let nextCast=[0,1.15,2.25][policy],nextInput=0;
    const reaction=[.28,.5,.64][policy], dodgeCd=[1.4,2.7,3.8][policy];
    const rod=G.S.eq.w==="w_ruyi";
    nan=false; hits=0;
    for (let frame=0;frame<Math.ceil(limit/dt);frame++) {
      const hp=P.hp, dx=f.x-P.x, dz=f.z-P.z, d=Math.hypot(dx,dz)||1e-8;
      const near=d<=(style.ranged ? 4 : Math.max(1.45,f.d.r+1.2));
      const danger=(f.state==="wind" && f.t>reaction && d<7) ||
        AI.hazards.some(h=>h.t<.32 && Math.hypot(h.x-P.x,h.z-P.z)<h.r);
      let wx=near ? 0 : dx/d,wz=near ? 0 : dz/d;
      let skill=0;
      action="";
      if (!frame || (danger && elapsed-lastDodge>dodgeCd && P.dashCharges>0 && P.dashT<=0 && P.mp>=MA.stats().mp)) {
        // 入场冲锋，之后遇到读条时尽量朝场心穿敌；全程走 input，禁止写无敌帧或跳过后摇。
        wx=dx/d; wz=dz/d; action="dash";
      } else if (P.hurtT<=0 && P.dashT<=0 && P.castT<=0 && elapsed>=nextInput) {
        const ready=elapsed>=nextCast && !(f.hiddenT>0);
        if (ready && P.atkI<0) {
          skill=order.find(k=>P["cd"+k]<=0 && !skip.has(k) &&
            d<=(k===3 ? 7 : style.ranged ? 4.1 : 2.7) &&
            P.mp>=(spirit && k!==3 ? style[k===1?"q":"e"].mp : k===3 ? 24 : 6)) || 0;
        }
        if (skill && rod && skill!==3 && (dx*Math.sin(P.face)+dz*Math.cos(P.face))/d<.8) {
          wx=dx/d; wz=dz/d; skill=0; // 方位技需先用摇杆转身，不能靠改写角色朝向对准。
        } else if (skill) action="s"+skill;
        else if ((near || (style.ranged && d<7)) && !P.atkQueued &&
                 (P.atkI<0 || (P.atkHit && !ready))) action="atk";
        if (action) nextInput=elapsed+[.06,.12,.21][policy];
      }
      axis[0]=c*wx-s*wz; axis[1]=s*wx+c*wz;
      const mp=P.mp, hit0=hits, tasks=fx.timers.length, missiles=fx.objs.length;
      const shield=P.shield, stock=P.dashCharges, atk=P.atkI, state=f.state;
      const node=skill && gfx.scene.children.at(-1);
      P.combat=Math.max(P.combat,1.5);
      j.updatePlayer(dt);
      if (P.atkI>=0 && atk!==P.atkI) {
        row.attacks++;
        if (P.atkI===style.atk.length-1) row.finishers++;
      }
      if (action==="dash" && P.dashCharges<stock) {
        row.dodges++; lastDodge=elapsed;
      }
      if (skill) {
        if (P["cd"+skill]>0 || P.mp<mp || hits>hit0) {
          row.casts++; nextCast=elapsed+[0,1.25,2.3][policy];
          // 扣灵却没有判定、弹道、后续任务或增益才属异常；正常被护盾吸收不误判。
          const orbit=G.S.slots.q==="gf_gourd_orbit" && skill===1 && gfx.scene.children.at(-1)!==node;
          if (hits===hit0 && tasks===fx.timers.length && missiles===fx.objs.length && P.shield===shield &&
              !orbit && !EQ.isSpinning() && !EQ.special.immortal()) row.empty++;
        } else skip.add(skill); // 灵力不足：等回灵后再试，不能因持续点同一空槽卡死普攻。
      }
      if (P.mp>mp) skip.clear();
      for (let i=foes.length-1;i>=0 && !P.dead && !f.dead;i--) {
        const enemy=foes[i];
        if (!enemy.dead) AI.update(enemy,dt);
      }
      if (!P.dead && !f.dead) AI.updateHazards(dt);
      if (f.state==="strike" && state!=="strike") row.strikes++;
      if (!P.dead && !f.dead) {
        EQ.update(dt);
        // 破甲、燃烧、灵甲倒计时也在灵兽子系统中，即使没有灵兽出战仍须推进。
        j.PETS.update(dt);
      }
      if (!P.dead && !f.dead) fx.update(dt,gfx.cam);
      elapsed=(frame+1)*dt;
      row.taken+=Math.max(0,hp-P.hp);
      row.peakFx=Math.max(row.peakFx,countFx());
      lock=f.stun>0 ? lock+dt : 0;
      row.maxLock=Math.max(row.maxLock,lock);
      frozen=P.atkI>=0 && P.atkI===lastState ? frozen+dt : 0;
      lastState=P.atkI;
      stale=hit0===hits && P.hurtT<=0 && near && !f.hiddenT ? stale+dt : 0;
      if (!valid(f)) { row.nan++; break; }
      if (f.dead || P.dead) break;
      if (frozen>2 || stale>10 || P.atkI>=style.atk.length) { row.stalls++; break; }
    }
    row.runs++;
    if (f.dead && !P.dead) row.wins++;
    if (!f.dead && !P.dead && elapsed>=limit) row.timeouts++;
    row.seconds+=elapsed;
  }
  function pair(build,boss,style,spirit) {
    factor=factors[build] ?? 1;
    G.S.realm=rank(boss);
    row={boss,build,realm:G.S.realm,moveRuns:{},runs:0,wins:0,seconds:0,damage:0,taken:0,
      maxLock:0,leaks:0,stalls:0,nan:0,empty:0,dodges:0,casts:0,peakFx:0,fullFx:0,timeouts:0,
      policies:[0,0,0],attacks:0,finishers:0,strikes:0};
    rows.push(row);
    reseed(build+":"+boss);
    // 复用首领外观，每局重建逻辑字段；召唤物仍由游戏原生 spawnFoe 创建。
    const original=G.spawnFoe(-1,[boss,0,23]), a=original.a;
    const scale=a.body?.scale.clone(), color=a.mat?.color.clone(), nail=a.nail?.visible;
    const trails=fx.trails.length, children=gfx.scene.children.length;
    try {
      for (let i=offset;i<rounds+offset;i++) {
        const token=undo.length, full=fullFxEvery>0 && i%fullFxEvery===0;
        reseed(build+":"+boss+":"+i);
        if (full) row.fullFx++; else headlessFx();
        if (scale) a.body.scale.copy(scale);
        if (color) a.mat.color.copy(color);
        if (a.nail) a.nail.visible=nail;
        a.flash=0;
        a.root.position.set(0,G.groundH(0,23),23);
        target={...original,d:full ? original.d : {...original.d,animate:noop}};
        foes[0]=target;
        try {
          fight(i,style,spirit);
        } catch (err) {
          errors.push({boss,build,round:i,error:String(err.stack||err).slice(0,750)});
          break;
        } finally {
          G.resetCombat(true); P.dead=false;
          for (const add of [...foes]) if (add!==target) G.removeFoe(add);
          if (countFx() || fx.trails.length!==trails || gfx.scene.children.length!==children ||
              fx.trails.some(t=>t.pts.length) || fx.ribbons.some(t=>t.pts.length)) row.leaks++;
          restored(token);
        }
      }
    } finally {
      foes[0]=original; G.removeFoe(original); target=null;
    }
    row.dps=row.damage/(row.seconds||1); row.meanTime=row.seconds/(row.runs||1);
  }
  try {
    swap(j,"paused",true); swap(ui,"fade",async()=>{});
    reseed("start"); swap(Math,"random",rng);
    const fresh={...j.newSave(),time:12,map:"tianji",x:0,z:23,realm:8,ruyi:1,
      moveArts:Object.fromEntries(moves.map(k=>[k,3])),gf};
    await j.begin(fresh);
    if (j.mapId!=="tianji") j.switchMap("tianji");
    for (const f of [...foes]) G.removeFoe(f);
    const paused=G.sfx.musicStats?.()?.paused ?? false;
    G.sfx.musicPause?.(true);
    undo.push(()=>G.sfx.musicPause?.(paused));
    for (const k of Object.keys(G.sfx)) if (typeof G.sfx[k]==="function") swap(G.sfx,k,noop);
    for (const k of ["float","toast","zone","boss","setBars","setCoin","setPot"]) swap(ui,k,noop);
    swap(G,"refreshHud",noop); swap(EQ,"syncSkillBar",noop);
    swap(input,"take",key=>action===key); swap(input,"axis",()=>axis);
    swap(G,"damageFoe",damage);
    for (const build of builds) {
      const [id,stage]=build.split(":");
      G.S.ruyi=Number(stage)||1;
      j.grantGear(G.S,id,true); j.onEquipChange();
      const spirit=id==="w_ruyi" || !!j.EQUIP[id].special;
      const [q=null,e=null]=spirit ? [] : arts[EQ.curStyleId()];
      G.S.slots={q,e,u:"gf_misc_meridian"};
      const style=EQ.curStyle();
      if (P.weaponId!==id || (stage && P.weaponStage!==Number(stage)) ||
          (spirit && (!style.q || !style.e))) throw Error("装备和技能栏不同步："+build);
      for (const boss of bosses) pair(build,boss,style,spirit);
    }
  } finally {
    try { G.resetCombat(true); }
    finally { restored(0); }
  }
  return {rows,errors,bosses,builds,moves,ms:Math.round(performance.now()-started)};
}
