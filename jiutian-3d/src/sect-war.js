// 护山之战：仅存战前事实和胜利结算。离场销毁临时守军，重新擂鼓从第一阵开战。
import { makeHumanoid, animateHumanoid } from "./actors.js";
import { makePetModel } from "./pet-models.js";
import { disposeTree } from "./gfx.js";

const FRONT=["山门迎敌","问剑台合围","血影叩山"];
const MAX=2200;
const alive=u=>u.hp>0 && !u.dead && !u.removed;
function lineup(f) {
  const list=[
    ["gqh","顾青禾","gqh",3,-4,"heal"],["ay","阿萤","ay",-3,-4,"bind"],
    ["hsl","黑石老人","hsl",2,-9,"ward"],["sy","扫叶老人","sy",-2,-9,"sweep"]
  ];
  if(f.dk2_done==="cover") list.push(["ql","秦烈","ql",0,-5,"guard"],["qin1","秦家死士","ql",2,-3,"guard"],
    ["qin2","秦家死士","ql",-2,-3,"guard"],["jsh","纪霜","jsh",5,-7,"heal"]);
  if(f.dk2_done==="law") list.push(["yzq","严正清","ys",0,-10,"law"]);
  if(["take_fire","nine_palace"].includes(f.c4_star)) list.push(["syq","沈砚秋","syq",6,-8,"star"]);
  if(["guard_fire","nine_palace"].includes(f.c4_star)) list.push(["sxc","石小锤","sxc",-6,-8,"cannon"]);
  if(f.c4_han==="exposed") list.push(["zzs","周执事","zzs",0,-8,"ward"]);
  if(f.c4_tide==="hero_zdc") list.push(["zdc","赵大川","zdc",0,5,"guard"],
    ["town1","青云铁卫","zdc",-2,5,"guard"],["town2","青云铁卫","zdc",2,5,"guard"]);
  if(f.c3_bond) list.push(["ycs","云裳","ycs",5,-1,"sweep"]);
  if(f.c3_kun==="saved") list.push(["kun","鲲鹏","kun",-5,-1,"tide"]);
  return list;
}
export function createWar(G) {
  const {P,ui,fx,sfx}=G;
  let army=null;
  const active=()=>!!army;
  const deployed=id=>!!army?.allies.some(u=>u.id===id);
  function deploy([id,name,look,x,z,role],i) {
    const a=look==="kun"?makePetModel("kun",2):makeHumanoid(look);
    const hp=role==="guard"?720:440, y=G.groundH(x,z);
    const u={id,name,role,a,x,y,z,hp,max:hp,cd:1+i*.23,cast:0};
    a.root.position.set(x,y,z); G.gfx.scene.add(a.root);
    u.label=ui.label("foe",'<span style="color:#aaffc7">'+name+'</span><div class="eb"><i style="width:100%;background:#59b48c"></i></div>',u,1.94);
    return u;
  }
  function reset() {
    if(!army) return;
    const old=army; army=null;
    for(const u of old.allies) { ui.removeLabel(u.label); disposeTree(u.a.root); }
    for(const f of old.foes) {
      f.sealTarget=null;
      if(!f.removed) G.removeFoe(f);
    }
    ui.boss(null);
  }
  const guard=id=>army?.allies.find(u=>u.id===id && alive(u));
  function breach(dmg,f) {
    if(!army || !alive(f) || f.sealTarget!==army.mark || !Number.isFinite(dmg) || dmg<=0) return;
    let n=dmg*(guard("yzq")?.hp ? .68:1)*(guard("zzs")?.hp ? .82:1);
    // 护卫优先以身抵阵，阵亡后压力传给其余同门与阵心。
    const u=army.allies.find(o=>o.role==="guard" && alive(o)) || army.allies.find(alive);
    if(u) {
      const block=Math.min(n*(u.role==="guard"?1:.36),u.hp);
      n-=block; u.hp-=block; u.a.flash=1;
      u.label.e.querySelector("i").style.width=100*u.hp/u.max+"%";
      if(!alive(u)) { u.a.root.visible=u.label.on=false; ui.toast(u.name+"力竭撤下"); }
    }
    army.gate=Math.max(0,army.gate-n);
    G.refreshQuest();
  }
  function wave() {
    const w=army, flags=G.S.flags;
    w.stage++; w.mark={x:0,z:-7,onHit:breach}; w.timer=0;
    function spawn(id,x,z,raid=false) {
      const f=G.spawnFoe(-1,[id,x,z]);
      f.pow=w.power; f.state="chase"; f.summoned=true;
      f.mhp=f.hp=Math.round(f.hp*w.health);
      if(raid) f.sealTarget=w.mark;
      w.foes.push(f);
      return f;
    }
    if(w.stage===1) {
      for(let i=-2;i<=2;i++) spawn(i%2?"blood_mage":"blood_guard",i*1.1,8-Math.abs(i),i!==0);
    } else if (w.stage===2) {
      for(const sign of [-1,1]) for(let i=0;i<3;i++) spawn(i===2?"blood_mage":"blood_guard",10*sign,-3*i,i!==1);
      // 阵心内应封存至魔君落地才现身，两位首领同时在场。
    } else {
      spawn("blood_lord",0,-2).storyBoss=true;
      if(flags.c4_han==="bribed") { spawn("hanchong_boss",0,-8); ui.toast("阵钥倒转！韩崇在阵心现身"); }
      for(const x of [-7,7]) spawn("blood_guard",x,-6,true);
    }
    sfx.warn(); ui.zone(FRONT[w.stage-1],w.stage===3?"擒贼擒王，勿失阵心":"护住问剑台 · 截杀破阵使");
    G.refreshQuest();
  }
  function start() {
    const {S:s}=G, f=s.flags;
    if(army || f.chapter5 || !f.c5Core || G.mapId!=="sect" || s.realm<17 || P.dead || G.inDuel() || G.busy() || P.combat>0) return false;
    if(P.fly) G.setFly(false);
    const eyes=f.c5Eyes||0;
    army={stage:0,allies:lineup(f).map(deploy),foes:[],gate:MAX,power:(1-eyes*.09)*(f.dk2_done==="extort"?1.15:1),health:1-eyes*.07};
    if(guard("jsh") && !f.c5Pills) { f.c5Pills=1; G.API.give({pot:4,bag:{peiyuan:2}}); ui.toast("纪霜送来战前灵丹"); }
    if(guard("yzq")) { P.shield=Math.max(P.shield||0,P.maxHp*.32); P.shieldT=15; }
    P.medT=0; P.combat=4;
    if (deployed(s.comp)) G.COMP.place();
    wave(); G.checkQuests(); G.save(); return true;
  }
  function act(u,dt) {
    if(!alive(u)) return;
    let target=null,dist=Infinity;
    for(const f of army.foes) {
      if(!alive(f)) continue;
      const d=Math.hypot(u.x-f.x,u.z-f.z);
      if(d<dist) { dist=d; target=f; }
    }
    const a=u.a, role=u.role;
    u.cd-=dt; u.cast=Math.max(0,u.cast-dt);
    if(target) a.root.rotation.y=Math.atan2(target.x-u.x,target.z-u.z);
    if(role!=="tide") animateHumanoid(a,dt,{speed:0,cast:u.cast});
    if(u.cd>0 || !target) return;
    u.cd=role==="guard"?1.6:3.6; u.cast=.45;
    const {x,z}=target,y=G.groundH(x,z);
    if(role==="ward" || role==="law" || role==="heal") {
      if(role==="law") { P.shield=Math.max(P.shield||0,P.maxHp*.1); P.shieldT=Math.max(P.shieldT||0,5); }
      else if(role==="heal") P.hp=Math.min(P.maxHp,P.hp+P.maxHp*.024);
      else { target.brk=3; fx.ring(0,G.groundH(0,-7)+.1,-7,3,0xffda75); }
      fx.sparkle(u.x,u.y+1,u.z,0x87edba,6); G.refreshHud(); return;
    }
    if(role==="guard" && dist>3.8) { u.cd=.2; return; }
    if(role==="star") fx.baguaSkyStrike(x,y,z,3);
    else if(role==="cannon") { fx.rockBurst(x,y,z,8,{hot:true}); fx.pillar(x,y,z,0xff8752); }
    else if(role==="tide") fx.petKunTide(x,y,z,3.2);
    else if(role==="bind" && !target.d.boss) target.rootT=1;
    else fx.spiralThrust(u.x,u.y+1,u.z,a.root.rotation.y,{length:dist,life:.25});
    const area=["star","cannon","tide"].includes(role);
    for(const f of army.foes) {
      if(!alive(f) || (f!==target && (!area || Math.hypot(f.x-x,f.z-z)>3))) continue;
      // 盟军可独力守住小股兵卒；斩将最后一击交还主角。
      const n=area?108:role==="sweep"?76:48;
      G.damageFoe(f,f.d.boss?Math.min(n,f.hp-1):n,false,0,0,0);
    }
  }
  function finish() {
    const {S:s}=G, f=s.flags, w=army;
    const gate=Math.ceil(w.gate/MAX*100), count=w.allies.filter(alive).length;
    const grade=w.gate===MAX && count===w.allies.length?"九天护道真仙":
      gate>=75 && count/w.allies.length>=.75?"青云擎天柱":gate>=40?"护山真人":"劫后守灯人";
    Object.assign(f,{chapter5:1,c5Gate:gate,c5Alive:count,c5Total:w.allies.length,c5Grade:grade});
    s.q.c5m4="done";
    G.grantGear(s,"b_qingyun_seal"); reset(); G.resetCombat(); G.COMP.place();
    G.API.give({coin:500+gate*4,xp:2500}); G.checkQuests(); G.save();
    sfx.level(); ui.zone("七十二峰长明 · "+grade,"山门 "+gate+"% · 盟友 "+count+"/"+f.c5Total+" · 获青云护山印");
    ui.toast("回山门寻陆小川，听战后诸事");
  }
  function update(dt) {
    if(!army) return;
    if(G.mapId!=="sect" || P.dead) { reset(); return; }
    if(army.gate<=0) {
      reset(); G.resetCombat(); G.COMP.place(); G.checkQuests(); G.save();
      ui.zone("阵心失守","整顿行装后可回山门再次擂鼓"); return;
    }
    P.combat=Math.max(P.combat,2);
    if(!army.foes.some(alive)) {
      if(army.stage===3) finish(); else wave();
      return;
    }
    army.timer+=dt;
    for(const u of army.allies) act(u,dt);
    // 首领久拖不决会以血祭冲击阵心，不能靠远遁无限等待。
    if(army.stage===3 && army.timer>12) {
      const lord=army.foes.find(f=>alive(f)&&f.d.boss);
      if(lord) { army.timer=6; lord.sealTarget=army.mark; breach(160*army.power,lord); lord.sealTarget=null; }
    }
  }
  function status() {
    return "<b>七十二峰 · "+FRONT[army.stage-1]+"</b><br><small>阵心 "+Math.ceil(army.gate/MAX*100)+
      "% · 同袍 "+army.allies.filter(alive).length+"/"+army.allies.length+" · 魔军 "+army.foes.filter(alive).length+"</small>";
  }
  return {start,active,status,deployed,reset,update,onKill:f=>{if(army?.foes.includes(f)) G.refreshQuest();},state:()=>army};
}
