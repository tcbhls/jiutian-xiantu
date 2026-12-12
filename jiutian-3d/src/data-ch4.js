export const REALMS4 = [
  { n: "元婴初期", hp: 1020, mp: 400, atk: 124, need: 3200 },
  { n: "元婴中期", hp: 1160, mp: 450, atk: 140, need: 4000 },
  { n: "元婴后期", hp: 1320, mp: 505, atk: 158, need: 5000 },
  { n: "元婴圆满", hp: 1500, mp: 565, atk: 178, need: 6400, gate: "化神" }
];

// 第四章只把已经发生的事写入存档；进度、路标和重进时的目标从同一组旗标派生。
export const NPCS4 = {
  syq: { map:"tianji", n:"沈砚秋", tt:"天机阁客卿阵师", look:"msz", x:0, z:-12, like:"o" },
  qgs: { map:"tianji", n:"钱管事", tt:"万宝拍卖行", look:"hss", x:-12, z:1, like:"g", face:1.2 },
  ay_tj: { map:"tianji", n:"阿萤", tt:"墙根卦摊", look:"ay", relId:"ay", romance:1, x:14, z:6, like:"g", face:-1.5, hidden:s => !!s.flags.ayCitySaved },
  ay_home: { map:"town", n:"阿萤", tt:"故园竹板声", look:"ay", relId:"ay", romance:1, x:-6.6, z:7.8, like:"g", face:2.3, hidden:s => !s.flags.ayCitySaved || s.comp === "ay" },
  lzw_tj: { map:"tianji", n:"陆醉翁", tt:"天涯酒剑仙", look:"lzw", relId:"lzw", x:-12, z:-10, like:"d", hidden:s => !s.flags.cellarMet },
  sxc_tg: { map:"tiangong", n:"石小锤", tt:"小锤铸剑坊", look:"sxc", relId:"sxc", x:13, z:3, like:"o", face:-1.4 },
  lpp: { map:"tiangong", n:"炉婆婆", tt:"地火守炉人", look:"swl", x:-4, z:2, like:"c", hidden:s => s.flags.c4_star === "take_fire" },
  dyq: { map:"huangsha", n:"独眼老七", tt:"鬼灯巷牙人", look:"hss", x:-14, z:2, like:"g", face:1.3 },
  agu: { map:"huangsha", n:"阿古", tt:"白骨荒漠向导", look:"wth", x:-6, z:4, like:"d", face:-1 }
};

const at = (map,x,z,d) => ({ map, at:() => [x,z], d });
const npc = (id,d) => { const {map,x,z} = NPCS4[id]; return at(map,x,z,d); };
export const QUESTS4 = {
  c4m1:{ n:"血钉追源 · 凝婴之路", ch:4, steps:[
    npc("syq","携血钉远行：天机城查母阵、天工城寻炉火、黄沙城追暗账，三城任选其一。元婴天劫已开。")] },
  c4m2:{ n:"炉火与星斗", ch:4, steps:[
    npc("syq","去天机阁请沈砚秋查验血钉，或先到天工城寻石小锤"),
    npc("sxc_tg","前往天工城东街小锤铸剑坊，击退宇文供奉"),
    npc("lpp","向地火总炉西畔的炉婆婆探问火脉"),
    at("tiangong",0,-25,"在城北赤焰裂谷深处引出炎魔·焚心"),
    npc("syq","到天机阁与沈砚秋议定地火去留。可先悟九宫、修四象、渡元婴劫。"),
    at("tianji",0,23,"出天机城南门，在城外破沈砚秋的星阵"),
    at("tiangong",0,-5,"赴天工城总炉北侧地火眼，击败守火人夺火")] },
  c4m3:{ n:"黄沙暗账 · 执事堂锄奸", ch:4, steps:[
    npc("dyq","赴黄沙城鬼灯巷找独眼老七打听血钉销赃人"),
    npc("agu","请阿古指路，追查白骨荒漠密窟"),
    at("huangsha",11,3,"赴城东古战场截杀血煞密使"),
    at("huangsha",20,-13,"闯入东北密窟，诛枯骨将军夺账"),
    at("town",5.6,6.2,"携密账回青云镇找周执事，拆阅韩崇封口信"),
    at("sect",0,-21.7,"在青云山北面执事堂前公布密账，当众诛韩崇")] },
  c4m4:{ n:"狼烟回防 · 守门人的誓言", ch:4, steps:[
    at("town",-3.4,11.6,"狼烟起！回青云镇南门与赵大川并肩守城"),
    at("town",-3.4,11.6,"兽潮已退，回城门与赵大川叙话"),
    at("town",-4,16,"往青云镇南门外西侧祭赵大川，拔起遗枪"),
    at("town",5.05,-9.5,"将厉沧调兵血符交给黑石老人，稳住古井南阵眼")] },
  sq_ay_city:{ n:"萤火卦 · 故园竹板声", ch:4, side:1, steps:[
    npc("ay_tj","在天机城东墙根救出阿萤"),
    at("town",-6.6,6,"护阿萤回青云镇茶摊，见吴瞎子"),
    npc("ay_home","持千年灵芝温养阿萤的眼脉（天机城拍卖行可得）")] },
  sq_desert:{ n:"流沙古魂 · 亡兄弯刀", ch:4, side:1, steps:[
    at("huangsha",11,3,"在黄沙城东古战场拾取刻有小骆驼的弯刀"),
    npc("agu","将弯刀交还鬼灯巷的阿古")] }
};

// 两条主线互不依赖；交战中断时只保留路线，不写入敌人实体和临时守阵状态。
export function syncChapter4(s,map) {
  const {flags:f,q} = s;
  if (!f.chapter3) return;
  if (!f.c4Trace && (["tianji","tiangong","huangsha"].includes(map) ||
    f.c4_syq || f.c4_yuwen || f.c4_dyq || f.c4_star || f.c4_han || f.chapter4 || q.c4m1 === "done")) f.c4Trace = 1;
  q.c4m1 = f.c4Trace ? "done" : 0;
  if (!f.c4Trace) return;
  q.c4m2 = f.c4_star || f.chapter4 ? "done" : f.c4Choice === "guard_fire" ? 5 : f.c4Choice === "take_fire" ? 6 :
    !f.c4_yuwen && (f.c4_syq || map === "tiangong") ? 1 : !f.c4_yuwen ? 0 :
    !f.firePact ? 2 : !f.yanmoDead ? 3 : f.c4_syq ? 4 : 0;
  q.c4m3 = f.c4_han || f.chapter4 ? "done" : f.hanTrial ? 5 : f.kuguDead ? 4 : f.spyDead ? 3 :
    f.aguGuide ? 2 : f.c4_dyq ? 1 : 0;
  if (f.chapter4) q.c4m4 = "done";
  else if (f.c4_star && f.c4_han) q.c4m4 = !f.c4_tide ? 0 : f.tookSpear ? 3 : f.c4_tide === "hero_zdc" ? 1 : 2;
  if (map === "tianji" || f.ayCitySaved || q.sq_ay_city != null)
    q.sq_ay_city = f.ayEyeCured ? "done" : f.ayGrandpaMet ? 2 : f.ayCitySaved ? 1 : 0;
  if (f.aguPact) q.sq_desert = f.aguDone ? "done" : f.aguBlade ? 1 : 0;
}

export function migrateChapter4(s) {
  const f = s.flags;
  if (f.chapter4) f.chapter3 = 1;
  if (!f.chapter3) return;
  if (f.c4_star) f.c4_syq = f.yanmoDead = 1;
  if (f.c4_star === "take_fire") delete s.fav.sxc_s;
  if (f.yanmoDead) f.firePact = f.c4_yuwen = 1;
  if (f.c4_han) f.kuguDead = 1;
  if (f.kuguDead) f.spyDead = f.aguGuide = f.c4_dyq = 1;
  if (f.ayEyeCured) f.ayGrandpaMet = 1;
  if (f.ayGrandpaMet) f.ayCitySaved = 1;
  if (f.kuguDead && !f.c4_han && !s.bag.han_ledger) s.bag.han_ledger = 1;
  if (f.c4_tide && !s.bag.licang_tally) s.bag.licang_tally = 1;
  if (f.chapter4 || (f.c4_tide && s.q.c4m4 === 3)) f.tookSpear = 1;
  if (f.c4_tide === "martyr_zdc" && s.q.sq_zdc !== "done") delete s.q.sq_zdc;
  // 仅补回已确权的唯一装备与传承，不按旗标重复发钱、加气血或改变穿戴。
  if (!Array.isArray(s.gear)) s.gear = [];
  if (!s.gf || typeof s.gf !== "object" || Array.isArray(s.gf)) s.gf = {};
  for (const [ok,id] of [
    [f.kuguDead,"w_huangsha_blades"],[f.tookSpear,"w_shoumen_spear"],
    [f.c4_star === "guard_fire" || f.c4_star === "nine_palace","w_pojun"],
    [f.c4_star === "take_fire" || f.c4_star === "nine_palace","b_star_chart"],
    [f.c4_star === "guard_fire","b_yanqiu_flag"],[f.lppLife || f.c4_star === "nine_palace","b_copper_cane"],
    [f.daolv === "ay","b_firefly_lamp"]
  ]) if (ok && !s.gear.includes(id)) s.gear.push(id);
  if (f.c4_star) s.gf.gf_mage_starfall ||= 1;
  if (f.yanmoDead || f.aguDone) s.gf.gf_saber_flame ||= 1;
  syncChapter4(s,s.map);
}
