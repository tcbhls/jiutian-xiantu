// 第五章独立回归：加载真实地形和巡哨，再换空旷战场逐帧复演两位魔将及攻阵兵。
export async function foes5({j,G,P,ok,start,go,foe}) {
  await start({realm:17,flags:{chapter1:1,chapter2:1,chapter3:1,chapter4:1,fly:1}});
  ok(await j.travel("moyuan") && P.x===0 && P.z===20,"断魂关落点");
  j.tick(.016,true);
  const w=j.W;
  ok(w.seals.length===3 && w.core && w.echo && w.portals.some(p=>p.to==="town"),"魔渊三副阵、母阵、残影与归阵");
  ok(foe("blood_guard") && foe("blood_mage") && !foe("blood_lord") && !foe("licang"),"魔军巡哨与剧情首领分开");
  ok([-1,1].every(k=>G.groundH(7*k,6)<0 && [-11,0,11].every(z=>G.groundH(6.2*k,z)===0)),"双涧六桥");
  let finite=true;
  w.group.traverse(o=>{
    if(!o.isMesh || !o.geometry?.attributes.position)return;
    if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();
    finite &&= Number.isFinite(o.geometry.boundingSphere.radius);
  });
  ok(finite && G.groundH(0,-23)>1,"魔渊场景顶点与高台");
  await j.travel("tianji");
  const step=f=>j.AI.update(f,.025);
  function spawn(kind,z=21) {
    go(0,23);Object.assign(P,{hp:P.maxHp,inv:0,shield:0,hurtT:0,rootT:0});
    return Object.assign(G.spawnFoe(-1,[kind,0,z]),{state:"chase",cd:0});
  }
  function finish(f,move) {
    if(f.state==="chase") { f.cd=0; step(f); }
    ok(f.state==="wind" && f.move===move && f.marks?.length>0,f.kind+" 起手 "+move);
    for(let i=0;i<94 && ["wind","strike"].includes(f.state);i++)step(f);
    ok(f.state==="chase" && f.cd>0 && Number.isFinite(f.x+f.z+f.hp+P.hp),f.kind+" 收势 "+move);
  }
  function clear() {
    for(const o of [...j.foes])G.removeFoe(o);
    G.resetCombat(true);
  }

  let hits=0,source=null,loss=0;
  const seal={x:0,z:21,onHit(n,f){hits++;source=f;loss+=n;}};
  let f=spawn("blood_guard",14);
  go(0,0);f.state="idle";f.sealTarget=seal;
  for(let i=0;i<140 && !hits;i++)step(f);
  ok(f.z>18 && hits===1 && source===f && loss>0 && P.hp===P.maxHp,"阵中避战不妨碍刀卫逼近、攻击山门");clear();
  f=spawn("blood_mage",18);f.blindT=.6;step(f);
  ok(f.state==="chase","致盲阻止血咒锁定");
  f.blindT=0;finish(f,"bloodRune");
  ok(P.hp<P.maxHp,"赤咒落地伤害");clear();
  f=spawn("blood_mage",18);f.sealTarget=seal;step(f);
  f.sealTarget={...seal};finish(f,"bloodRune");
  ok(hits===1 && P.hp===P.maxHp,"上一波血印不能伤及换防后的阵心");clear();

  f=spawn("licang");finish(f,"cutStone");const n=f.marks.length;
  ok(n===3 && P.hp<P.maxHp,"厉沧断碑斩");
  finish(f,"tombRing");f.hp=f.mhp*.4;step(f);
  finish(f,"cutStone");
  ok(f.phase===2 && f.marks.length>n,"厉沧半血分刃");clear();

  f=spawn("blood_lord");finish(f,"bloodLotus");
  ok(f.marks.length===6 && P.hp===P.maxHp,"血莲中心留有生门");
  f.hp=f.mhp*.4;step(f);const wounded=f.hp;
  P.inv=1;finish(f,"harvestBlood");
  ok(f.phase===2 && f.hp===wounded,"无敌避过血祭时魔君不能回血");
  f.sequence=0;P.inv=0;finish(f,"harvestBlood");
  ok(f.hp>wounded && f.hp-wounded<=1.25*(P.maxHp-P.hp)+.001,"血祭只按实际伤害吸血");
  finish(f,"sevenNails");
  ok(f.marks.length===7,"七钉阵心与六处偏钉");
  finish(f,"bloodLotus");ok(f.marks.length===7,"二阶段血莲倒卷");clear();
}
