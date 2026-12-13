// 使用真实 NPC、地点、选项和伤害结算。独立序列化给无头浏览器，不依赖外层变量。
export async function story4({j,G,ui,P,start,npc,use,choose,close,go,tick,foe,kill,ok}) {
  const flags = { chapter3:1, fly:1, bossDead:1, cellarMet:1 };
  const begin = (extra={},options={}) => start({realm:13,coin:6000,flags:{...flags,...extra},...options});
  const visit = async id => { go(0,0); await j.travel(id); ok(j.mapId===id,"到达 "+id); };
  const visible = id => j.npcs.some(n => n.id===id && n.a.root.visible);
  const act = (id,label) => { npc(id); choose(label); };
  const tagged = tag => j.foes.find(f => !f.dead && f.event === "c4:"+tag);
  const bid = (lot,withdraw=false) => {
    act("qgs","天机奇珍竞拍");
    ui.panel.querySelector('[data-i="' + lot + '"]').click();
    choose("举牌");
    if (withdraw) choose("撤牌");
    else { choose("举牌"); close(); }
  };
  const conclude = () => {
    act("hsl","稳住古井"); close();
    ok(j.S.flags.chapter4 && j.S.q.c4m4==="done" && j.S.bag.licang_tally===1,"镇长稳井 · 血符留存");
  };

  // 路线一：黄沙先行，熟客买账、亲自破案、双全线、体修守城。
  let s = await begin({ghostBought:1,linTruth:1,zdcBody:1,aySeaSaved:1,sxcSketch:1},
    {gf:{gf_mage_turtle:1},bag:{core1:3,core2:2}});
  ok(s.q.c4m1===0 && s.q.c3m4==="done","旧档交钉衔接");
  await visit("huangsha");
  ok(s.q.c4m1==="done" && s.q.c4m2!=null && s.q.c4m3===0,"三城任选 · 双主线");
  ok(npc("dyq").includes("半价"),"鬼市熟客差分");
  let money = s.coin;
  choose("买暗账"); close();
  ok(s.coin===money-150 && s.flags.c4_dyq,"熟客半价");
  act("dyq","购血影"); act("dyq","购天机"); act("dyq","原石赌石");
  ok(s.moveArts.ma_shadow===1 && s.gf.gf_misc_dragon_trap,"黑市身法阵图");
  act("agu","寻亡兄"); close(); act("agu","带我入"); close();
  use(11,3); kill(tagged("spy")); close();
  use(11,3); close(); act("agu","归还"); close();
  ok(s.q.sq_desert==="done" && s.gf.gf_saber_flame && !G.W.aguBlade.visible,"失刀归还与授法");
  use(20,-13); kill("kugu_gen"); close();
  ok(s.flags.kuguDead && s.bag.han_ledger===1 && s.gear.includes("w_huangsha_blades"),"密窟铁证双刃");
  await visit("town");
  ok(npc("zzs").includes("沈墨"),"冤案手札差分");
  choose("当众揭发"); close(); await visit("sect");
  use(0,-21.7); choose("诛杀"); kill("hanchong_boss");
  ok(foe("hanchong_boss")?.phase===2,"韩崇半血变身不可跳过"); kill("hanchong_boss");
  close();
  ok(s.flags.c4_han==="exposed" && s.q.c4m3==="done" && s.q.c4m4==null,"当众锄奸，单线不抢开终局");
  await visit("tianji");
  act("syq","呈上"); close();
  act("syq","九宫护劫"); choose("死守"); close();
  ok(!s.flags.ninePalaceLore,"论阵答错不发奖励");
  act("syq","九宫护劫"); choose("中宫承雷"); close();
  act("syq","阵道再问"); choose("锁住"); close();
  ok(s.flags.ninePalaceLore && s.gf.gf_sword_star,"九宫护劫与星剑");
  act("lzw_tj","论元婴"); close(); ok(s.gf.gf_gourd_heaven,"酒楼元婴剑丸");
  money = s.coin; const quote=13*s.bag.core1+39*s.bag.core2; act("qgs","高价出售");
  ok(s.coin===money+quote && !s.bag.core1 && !s.bag.core2,"妖丹溢价清仓");
  money = s.coin; bid(1,true); ok(s.coin===money && !s.bag.millennium_zhi,"撤牌零扣款");
  bid(1); bid(2); bid(0);
  ok(s.bag.millennium_zhi && s.bag.shouyuan_dan && s.bag.star_iron>=2,"竞拍交割三件奇珍");
  act("ay_tj","迷踪智遁"); close(); ok(s.flags.ayCitySaved && !visible("ay_tj"),"智遁回乡");
  await visit("tiangong");
  ok(/器阵相合】草图/.test(npc("sxc_tg")),"铸剑旧友差分"); choose("击退"); kill("yuwen_guard");
  act("lpp","守火之托"); close();
  const before=s.bonusHp || 0;
  act("lpp","赠延寿"); close();
  ok(s.flags.lppLife && s.bonusHp===before+45 && s.gear.includes("b_copper_cane"),"延寿洗髓一次");
  act("lpp","地火站桩"); choose("站桩四息"); go(3,2); tick(.2);
  ok(!s.gf.gf_body_furnace,"移动打断站桩");
  act("lpp","地火站桩"); choose("站桩四息"); tick(4.6); close();
  ok(s.gf.gf_body_furnace,"天地熔炉金身");
  use(0,-25); kill("yanmo_boss");
  ok(s.flags.yanmoDead && s.bag.ruyi_mat4===1 && s.bag.star_iron>=3,"炎魔必掉火髓和星铁");
  await visit("tianji");
  act("syq","议定"); choose("九宫代火"); close();
  ok(s.flags.c4_star==="nine_palace" && s.gear.includes("w_pojun") && s.gear.includes("b_star_chart") &&
    s.gf.gf_mage_starfall && s.q.c4m4===0,"九宫双全与守城开启");
  await visit("town");
  ok(!visible("ay") && visible("ay_home"),"迁居后茶摊只出现一个阿萤");
  act("wxz","扶爷孙"); close(); act("ay_home","问起爷爷"); close();
  ok(s.flags.ayDone && s.gf.gf_misc_firefly && s.q.sq_ay==="done","茶摊补回旧卦摊机缘");
  act("ay_home","温养"); close(); act("ay_home","结契"); close();
  ok(s.flags.ayGrandpaMet && s.flags.daolv==="ay" && s.flags.ayEyeCured && s.q.sq_ay_city==="done" &&
    s.gear.includes("b_firefly_lamp") && s.rel.ay.stage===4 && !s.bag.millennium_zhi,"认亲治眼 · 阿萤结契");
  act("ay_home","邀请同游"); tick(.1);
  act("zdc","并肩"); tick(.2);
  ok(G.C4.defending() && !visible("zdc") && G.COMP.statusLine().includes("赵大川"),"守门援军出阵");
  kill("beast_king"); tick(.2);
  ok(!G.C4.defending() && s.comp==="ay" && G.COMP.statusLine().includes("阿萤"),"战后恢复同游");
  act("zdc","收徒");
  ok(s.flags.zdcPupil && s.flags.c4_tide==="hero_zdc" && s.gear.includes("w_shoumen_spear") && s.moveArts.ma_bull,"炼体拜师授枪");
  conclude();
  await j.begin(JSON.parse(JSON.stringify(s))); s=j.S;
  ok(s.flags.chapter4 && s.q.c4m4==="done" && s.bonusHp===before+45 && s.comp==="ay","重进不重复结算");
  j.openMenu("人物");
  const dismiss=[...document.querySelectorAll("#panel button")].find(b=>b.textContent==="请她先回去");
  ok(dismiss && document.querySelector("#panel").textContent.includes("情缘 道侣"),"阿萤人物页同游与情缘");
  dismiss.click(); ui.closePanel();
  ok(!s.comp && s.flags.daolv==="ay","遣返同游不解契");

  // 路线二：强抽、封口、凡身殉城；用合法中途检查点覆盖两地断线恢复。
  s=await begin({c4_syq:1,yanmoDead:1},{realm:12,moveArts:{ma_wind:1}});
  await visit("tianji");
  act("ay_tj","强斩"); kill("tianji_cmd"); close();
  ok(s.flags.ayCitySaved && s.moveArts.ma_maze,"正面突围");
  bid(3); ok(s.gf.gf_sword_star,"珍本竞拍");
  act("syq","议定"); choose("强取地火"); close();
  await visit("tiangong");
  use(0,-5); choose("与守火人");
  await visit("huangsha"); await visit("tiangong");
  ok(!foe("lpp_boss") && visible("lpp") && s.q.c4m2===6,"强抽中断回到地火眼");
  use(0,-5); choose("与守火人"); kill("lpp_boss"); close();
  ok(s.flags.c4_star==="take_fire" && !visible("lpp") && G.W.lppStele.visible && s.moveArts.ma_thunder &&
    s.fav.sxc===-20 && !s.gear.includes("w_pojun"),"强抽陨落、决裂、得雷遁");
  await visit("huangsha");
  act("dyq","打服"); kill(tagged("thug")); close(); act("agu","带我入"); close();
  use(11,3); kill(tagged("spy")); close(); use(20,-13); kill("kugu_gen"); close();
  await visit("town"); money=s.coin;
  act("zzs","收金封口"); close();
  ok(s.flags.c4_han==="bribed" && !visible("zzs") && !s.bag.han_ledger && s.moveArts.ma_shadow===2 && s.coin===money+3000,"封口失踪与瞬步二重");
  act("zdc","无阵硬守"); kill("beast_king");
  ok(s.flags.c4_tide==="martyr_zdc" && !visible("zdc") && !s.gear.includes("w_shoumen_spear"),"凡躯殉城");
  use(-4,16); close();
  ok(s.gear.includes("w_shoumen_spear") && G.W.zdcGrave.visible && !G.W.zdcSpear.visible,"坟头拔枪");
  conclude();

  // 路线三：护火对决、筑基守门；另验未援大川时布四象亦可保命。
  s=await begin({c4_syq:1,yanmoDead:1,c4_han:"exposed",zdcDone:1},{gf:{gf_misc_dragon_trap:1}});
  await visit("tianji");
  act("syq","议定"); choose("护生拒抽"); close(); use(0,23); kill("syq_boss"); close();
  ok(s.flags.c4_star==="guard_fire" && s.gear.includes("w_pojun") && s.gear.includes("b_yanqiu_flag"),"护生得旗与剑");
  await visit("town"); act("zdc","并肩"); ok(P.shield>0,"筑基四象守门"); kill("beast_king"); act("zdc","接过");
  ok(s.flags.zdcFate==="built" && s.flags.c4_tide==="hero_zdc" && !s.flags.zdcPupil,"筑基存活不拜师");
  conclude();
  s=await begin({c4_star:"guard_fire",c4_han:"exposed"},{gf:{gf_mage_turtle:1}});
  act("zdc","布四象"); kill("beast_king");
  ok(s.flags.zdcFate==="array" && s.flags.c4_tide==="hero_zdc","四象救凡人");
}
