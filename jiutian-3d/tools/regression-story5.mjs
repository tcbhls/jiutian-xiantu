// 从四章结束的旧档进入，经真实对话、地图点位及击杀回调验证三种裁决。
export async function story5({j,G,P,ui,start,ok,go,npc,use,choose,close,kill,foe}) {
  const begin=(flags={},extra={})=>start({realm:17,flags:{chapter4:1,fly:1,...flags},...extra});
  const visit=async map=>{go(0,0);await j.travel(map);ok(j.mapId===map,"第五章抵达 "+map);};
  const act=(id,label)=>{npc(id);choose(label);close();};
  const hit=kind=>{kill(kind);if(foe(kind)?.phase===2) kill(kind);close();};
  const reopen=async()=>{await j.begin(JSON.parse(JSON.stringify(j.S)));return j.S;};
  let s=await begin({},{q:{sq_lsn:"done"},gf:{gf_misc_dragon_trap:1}});
  ok(s.q.c5m1===0 && s.bag.licang_tally===1,"旧档续接并恢复唯一血符");
  ok(npc("lsn").includes("赤铜"),"早年阵盘差分");choose("接过木匣");close();
  await visit("moyuan");act("zfy","与她结盟");
  ok(s.flags.zfyMet && s.flags.c5Pact && s.q.c5m1===2 && G.RD.met("zfy"),"祝绯烟入册与分线");
  use(10,-12);choose("叩碎冰魄");close();
  ok(s.flags.c5Seals===4 && s.flags.c5Eyes===1 && !G.W.seals[2].visible,"北阵可先断");
  use(12,11);choose("强攻");ok(G.C5.engaged(),"守阵战开启");
  await visit("town");await visit("moyuan");
  ok(!G.C5.engaged() && G.W.seals[0].visible && !G.W.seals[2].visible,"断线只丢临时战斗");
  use(12,11);choose("强攻");
  const guard=j.foes.find(o=>o.event==="c5:seal0");
  hit(guard);
  ok(s.flags.c5Eyes===2 && s.q.sq_bloodseal===2,"只结算本场守阵者");
  use(16,0);choose("拂镜");close();
  ok(s.flags.c5Eyes===3 && s.q.sq_bloodseal==="done" && s.gear.includes("w_xuelian") &&
    s.bag.ruyi_mat5===1 && s.rel.zfy.stage>=2,"三眼解封、血莲与混元金精");
  use(-14,6);close();use(-15,1);close();
  ok(s.q.c5m1==="done" && s.q.c5m2===0 && !G.W.echo.visible,"遗骨与留影");
  use(-14,-6);choose("生擒厉沧");
  ok(G.C5.engaged() && P.shield>0 && foe("licang").trapT>0,"阵盘护身，未装槽困龙亦可用");
  s=await reopen();
  ok(!foe("licang") && s.q.c5m2===0 && s.bag.ruyi_mat5===1,"战中重载不复制敌人和金精");
  use(-14,-6);choose("生擒厉沧");hit("licang");
  ok(s.flags.c5Captive && !s.flags.c5Li && s.q.c5m2===1,"生擒与处置分步存档");
  await visit("town");
  s=await reopen();
  use(-6,-10.4);choose("执法堂");close();
  ok(s.flags.c5Li==="law" && !s.flags.c5Captive && !s.gf.gf_misc_meridian &&
    s.q.c5m3===0 && s.bag.star_iron>=2 && s.bag.millennium_zhi>=1,"执法堂昭雪，礼与指法互斥");
  const count=s.bag.star_iron;
  s=await reopen();G.C5.update(.1);
  ok(s.bag.star_iron===count,"重进不补发年礼");
  s.clock+=480*12;G.C5.update(.1);G.C5.update(.1);
  ok(s.bag.star_iron===count+2,"新年仅寄一次");
  await visit("moyuan");use(0,-19);close();use(0,-23);choose("夺枢");close();
  ok(s.q.c5m3==="done" && s.q.c5m4===0 && !G.W.core.visible,"母阵倒转，护山战待命");
  await visit("sect");npc("lxc");
  ok(ui._ops.some(([label])=>label.includes("擂响战鼓")),"山门战前准备");choose("告辞");

  // 另外两线不要求在第一章修盘，且两位关键人物同游时不依赖原地模型。
  s=await begin({daolv:"lsn"},{comp:"lsn"});
  use(1.6,-5.2);choose("接过木匣");close();
  await visit("moyuan");act("zfy","只借路");
  use(-14,6);close();use(-15,1);close();use(-14,-6);
  ok(!ui._ops.some(([label])=>label.includes("生擒厉沧")),"未习阵法不能生擒");
  choose("打听生擒");close();use(-14,-6);choose("正面决战");hit("licang");
  await visit("town");use(-6,-10.4);choose("交还两半");close();
  ok(s.flags.c5Li==="slain" && !s.flags.c5Pact && s.comp==="lsn" && !s.flags.c5Eyes,"无前置斩杀，保留同游与未破副阵");
  s=await begin({c5Trust:1,daolv:"zfy",zfyMet:1,c5Echo:1},{comp:"zfy",gf:{gf_misc_dragon_trap:1}});
  await visit("moyuan");use(4,17);choose("与她结盟");close();
  use(-14,-6);choose("生擒厉沧");hit("licang");
  await visit("town");use(-6,-10.4);choose("手刃");close();
  ok(s.comp==="zfy" && s.flags.c5Pact && s.flags.c5Li==="vengeance" && s.gf.gf_misc_meridian &&
    !s.bag.millennium_zhi,"圣女同游仍可结盟，三娘亲偿旧债授指法");
}
